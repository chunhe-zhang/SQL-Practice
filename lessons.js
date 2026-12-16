const table = (title, columns, rows) => ({ title, columns: columns.split('|'), rows });
const sql = query => ({ sql: query.trim() });
const example = (title, question, ...blocks) => ({ title, question, blocks });
const lesson = (id, title, required, learn, summary, concepts, ...examples) => ({
  id, title, required, learn, summary, concepts, examples
});
const chapter = (id, title, summary, parts) => ({ id, title, summary, parts });

export const chapters = [
  chapter('fundamentals', 'SQL Foundations', 'Review the query clauses, expressions, and date operations used throughout the course.', [
    lesson('select', 'Query Clauses and Logical Processing Order', false, [7, 120],
      'Read SELECT, WHERE, DISTINCT, ORDER BY, and LIMIT as stages of a query.',
      [
        'FROM and JOIN produce input rows. WHERE filters those rows. GROUP BY and HAVING operate on groups when present. The SELECT list defines the output columns, DISTINCT removes duplicates across those columns, and ORDER BY and LIMIT determine the final order and size.',
        'AS gives an output expression a name. An output alias is available in ORDER BY, but WHERE filters before the output expression exists. CASE uses the first matching WHEN. LIKE matches a pattern, IN tests membership, and BETWEEN includes both endpoints.',
        'Use a unique tie-breaker when LIMIT must return the same rows for the same data. A deterministic ORDER BY is also the basis for cursor pagination.'
      ],
      example('Preview the highest-priority tickets', 'Return two tickets for team 8. Break ties by the smallest ticket ID.',
        table('tickets', 'ticket_id|team_id|priority', [[13,8,5],[12,9,9],[14,8,4],[10,8,5]]),
        sql(`
SELECT ticket_id, priority
FROM tickets
WHERE team_id = 8
ORDER BY priority DESC, ticket_id
LIMIT 2;`),
        table('After filtering and sorting', 'ticket_id|priority', [[10,5],[13,5],[14,4]]),
        'LIMIT keeps tickets 10 and 13. The next page starts at priority < 5, or at priority = 5 with ticket_id > 13. The two comparisons follow the directions of their respective sort keys.'
      )
    ),
    lesson('dates', 'DATE, TIMESTAMP, INTERVAL, and DATE_TRUNC', true, [10, 119],
      'Choose a time type and use explicit boundaries for calendar reports.',
      [
        'DATE represents a calendar date. TIMESTAMP represents a date and clock time without a time zone. TIMESTAMPTZ represents an instant. The displayed clock time for a TIMESTAMPTZ depends on the session time zone.',
        'Use an inclusive start and an exclusive end for adjacent reporting windows. DATE_TRUNC maps a time to the beginning of a period. INTERVAL expresses an offset such as one month or seven days. A month has variable length, so use calendar month boundaries for monthly reporting.'
      ],
      example('Assign March events to their reporting month', 'For timestamp values stored in local business time, select March 2025 events and label them with the month start.',
        sql(`
SELECT event_at, DATE_TRUNC('month', event_at)::date AS month_start
FROM events
WHERE event_at >= TIMESTAMP '2025-03-01'
  AND event_at <  TIMESTAMP '2025-04-01'
ORDER BY event_at;`),
        table('March predicate evaluated at the boundaries', 'event_at|included|month_start', [
          ['2025-02-28 23:59:59.999','no','—'],['2025-03-01 00:00:00','yes','2025-03-01'],
          ['2025-03-31 23:59:59.999','yes','2025-03-01'],['2025-04-01 00:00:00','no','—']
        ]),
        'For an instant stored as TIMESTAMPTZ, construct both bounds in the reporting time zone. Convert each instant to that zone before deriving a calendar date. A local day can be 23 or 25 hours across a daylight-saving transition.'
      )
    )
  ]),
  chapter('joins', 'Joins and Join Types', 'Control matching, missing rows, and the grain of a joined result.', [
    lesson('join-types', 'INNER, LEFT, RIGHT, FULL, SELF, and CROSS JOIN', true, [11, 53],
      'Predict which rows each join preserves and how many rows a match produces.',
      [
        'INNER JOIN emits one row per matching pair. LEFT JOIN also preserves unmatched left rows and fills the right columns with NULL. RIGHT JOIN preserves unmatched right rows. FULL JOIN preserves unmatched rows from both sides.',
        'A self join uses aliases to give one table two roles, such as employee and manager. CROSS JOIN creates every pair without a match condition. A two-store table crossed with three dates gives six store-date rows.'
      ],
      example('Show orders alongside the customer directory', 'The directory contains customers 1 and 2. Preserve both customers even when they have no orders.',
        table('orders', 'order_id|customer_id', [[11,1],[12,1],[14,3]]),
        sql(`
SELECT c.customer_id, o.order_id
FROM customers c
LEFT JOIN orders o USING (customer_id)
ORDER BY c.customer_id, o.order_id;`),
        table('LEFT JOIN output', 'customer_id|order_id', [[1,11],[1,12],[2,null]]),
        'Customer 1 appears twice because two orders match. INNER JOIN keeps the first two rows. FULL JOIN adds the order for customer 3. In a full join with USING, the unqualified customer_id column is the merged key from the two sides.'
      )
    ),
    lesson('join-filter', 'Join Predicates in ON and Row Filters in WHERE', true, [65, 3],
      'Place predicates according to which rows an outer join must preserve.',
      [
        'ON defines which pairs match. WHERE evaluates after unmatched outer-join rows have been extended with NULL. A right-side equality test in WHERE rejects those unmatched rows because it evaluates to UNKNOWN.',
        'In a LEFT JOIN, put a filter on qualifying right-side rows in ON when every left row must remain. Put a filter in WHERE when it should exclude a final row. A filter on the left table inside ON can prevent a match while preserving that left row.'
      ],
      example('Count paid orders for every customer', 'Customer 2 has an order, but it is pending. Include customer 2 with a count of zero.',
        sql(`
SELECT c.id, COUNT(o.id) AS paid_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'
GROUP BY c.id
ORDER BY c.id;`),
        table('After LEFT JOIN, before GROUP BY', 'c.id|o.id|o.status', [[1,11,'paid'],[2,null,null]]),
        table('Output after COUNT(o.id)', 'id|paid_orders', [[1,1],[2,0]]),
        'COUNT(*) would count the placeholder row for customer 2. Moving the status predicate to WHERE would remove customer 2 entirely. Adding OR o.id IS NULL to that WHERE clause still misses a customer whose only matched rows are pending.'
      )
    ),
    lesson('join-fanout', 'Join Cardinality and Pre-Aggregation', true, [108, 115],
      'Find the grain of each input and prevent duplicate contributions to a total.',
      [
        'Grain describes what one row represents. Before joining, check whether each join key appears once or many times on each side. For a matched key with m rows on the left and n on the right, an equality join produces m × n pairs.',
        'Aggregate independent measures to their common reporting grain before joining. SUM(DISTINCT amount) removes repeated values, which can also remove real payments that happen to have equal amounts.'
      ],
      example('Compute units and payments per order', 'Order 10 has two item lines and two payments. Include order 11 even when it has neither.',
        table('Bad intermediate result from joining both detail tables on order_id', 'line_id|quantity|payment_id|amount', [[1,2,41,60],[1,2,42,40],[2,1,41,60],[2,1,42,40]]),
        'This result sums to 6 units and 200 paid. Aggregate items and payments independently, then join each result back to the order.',
        sql(`
WITH item_totals AS (
    SELECT order_id, SUM(quantity) AS units FROM items GROUP BY order_id
), payment_totals AS (
    SELECT order_id, SUM(amount) AS paid FROM payments GROUP BY order_id
)
SELECT o.order_id, COALESCE(i.units, 0) AS units, COALESCE(p.paid, 0) AS paid
FROM orders o
LEFT JOIN item_totals i USING (order_id)
LEFT JOIN payment_totals p USING (order_id)
ORDER BY o.order_id;`),
        table('Output at order grain', 'order_id|units|paid', [[10,3,100],[11,0,0]])
      )
    ),
    lesson('intervals', 'Non-Equi Joins and Half-Open Intervals', true, [90, 124],
      'Compare interval bounds and control how often a matched pair is counted.',
      [
        'A non-equi join uses a comparison such as < or >= as part of its match condition. Two nonempty half-open intervals [a_start, a_end) and [b_start, b_end) overlap when a_start < b_end and b_start < a_end.',
        'Intervals that only touch at an endpoint do not overlap. If NULL means an open end, allow that case explicitly. In a self join, a.id < b.id keeps each unordered pair once. Use a.id <> b.id when each endpoint needs its own overlap count.'
      ],
      example('Find conflicting reservations', 'Emit each pair of overlapping bookings for the same resource once.',
        table('Comparison with booking 1, [10:00, 11:00)', 'other booking|interval|overlap', [[2,'[09:45, 10:15)','yes'],[3,'[11:00, 12:00)','no'],[4,'[10:30, open)','yes']]),
        sql(`
SELECT a.id AS first_id, b.id AS second_id
FROM bookings a JOIN bookings b
  ON a.resource_id = b.resource_id AND a.id < b.id
 AND (b.ends_at IS NULL OR a.starts_at < b.ends_at)
 AND (a.ends_at IS NULL OR b.starts_at < a.ends_at)
ORDER BY a.id, b.id;`),
        'For booking 1, the matching pairs are (1, 2) and (1, 4). The strict comparisons exclude booking 3 from this pair list.'
      )
    )
  ]),
  chapter('aggregation', 'Aggregations, GROUP BY, and HAVING', 'Define reporting grain and compute counts, ratios, and distributions.', [
    lesson('groups', 'GROUP BY, Aggregate Functions, and HAVING', true, [1, 16],
      'Choose the output grain and decide whether a condition filters rows or groups.',
      [
        'GROUP BY returns one row per combination of its keys. COUNT(*) counts input rows, COUNT(column) counts non-NULL values, and COUNT(DISTINCT column) counts distinct non-NULL values. SUM and AVG skip NULL inputs. SUM and AVG over an empty input return NULL.',
        'WHERE filters before grouping. HAVING filters aggregate groups. When a question asks for the distribution of an aggregate, compute one row per entity first and group those rows a second time.'
      ],
      example('Find customers with at least two paid orders', 'Count paid orders by customer. Return only customers whose paid count is two or greater.',
        table('orders', 'customer_id|order_id|status', [[1,10,'paid'],[1,11,'paid'],[2,12,'pending'],[3,13,'paid']]),
        sql(`
SELECT customer_id, COUNT(*) AS paid_count
FROM orders
WHERE status = 'paid'
GROUP BY customer_id
HAVING COUNT(*) >= 2;`),
        table('Groups before HAVING', 'customer_id|paid_count', [[1,2],[3,1]]),
        'The output is customer 1 with a count of 2. For a histogram, keep all customer-level counts and group those counts again. Drive the first step from the customer table if the zero bucket must be included.'
      )
    ),
    lesson('ratios', 'FILTER, CASE, and Conditional Aggregation', true, [14, 80, 86],
      'Compute several metrics from one group and combine rates at the correct grain.',
      [
        'FILTER gives each aggregate its own input condition. SUM(CASE WHEN condition THEN amount ELSE 0 END) expresses a similar conditional sum. A pivot can use one aggregate per target column, such as MAX(address) FILTER (WHERE role = \'billing\'). Confirm at most one billing address per group if that value must be unique.',
        'Cast the numerator before division to preserve fractions. NULLIF(denominator, 0) yields an undefined rate when there is no eligible population. To combine group rates across unequal groups, add numerators and denominators separately.'
      ],
      example('Compute sales per view for each store', 'Keep stores that appear in the event table, including those with sales and zero views.',
        sql(`
WITH counts AS (
    SELECT store_id,
           COUNT(*) FILTER (WHERE kind = 'sale') AS sales,
           COUNT(*) FILTER (WHERE kind = 'view') AS views
    FROM events GROUP BY store_id
)
SELECT store_id, sales::numeric / NULLIF(views, 0) AS sales_per_view
FROM counts ORDER BY store_id;`),
        table('Intermediate counts and final ratio', 'store_id|sales|views|sales_per_view', [[1,2,8,0.25],[2,0,4,0],[3,1,0,null]]),
        'Store 2 has a measured rate of zero. Store 3 has no valid denominator. Confirm which sales are eligible before combining rates across stores.'
      )
    ),
    lesson('distributions', 'PERCENTILE_CONT and Cumulative Frequencies', false, [32, 57],
      'Find medians in raw observations and in tables compressed to value-count pairs.',
      [
        'PERCENTILE_CONT(0.5) interpolates between the two central observations for an even row count. PERCENTILE_DISC selects a value from the input distribution. Both are ordered-set aggregates that take the sort order inside WITHIN GROUP.',
        'One frequency row can represent many observations. Computing a percentile across the distinct values alone gives every frequency bucket equal weight. Cumulative frequencies give the range of positions represented by each value.'
      ],
      example('Find the median wait from counts', 'A wait of 2 days occurred twice, 5 days occurred three times, and 12 days occurred once.',
        sql(`
SELECT wait, frequency,
       SUM(frequency) OVER (ORDER BY wait ROWS UNBOUNDED PRECEDING) AS last_pos
FROM wait_histogram
ORDER BY wait;`),
        table('Position ranges after cumulative sum', 'wait|frequency|first_pos|last_pos', [[2,2,1,2],[5,3,3,5],[12,1,6,6]]),
        'The central positions are 3 and 4. Both lie within the range for 5, so the median is 5. With positive integer frequencies and total n, the two positions are (n + 1) / 2 and (n + 2) / 2 using integer division. Average the values found at those two positions.'
      )
    )
  ]),
  chapter('subqueries', 'Subqueries, NULL, and Set Operations', 'Compare rows with groups, test membership, and preserve missing values where they matter.', [
    lesson('scalar', 'Scalar and Correlated Subqueries', true, [43, 87],
      'Distinguish the shape of a subquery result from its dependency on an outer row.',
      [
        'A scalar subquery must produce at most one row and one column. Zero rows become NULL and more than one row is an error. A correlated subquery refers to an outer column. It can be scalar, as in a team average, or return a set, as in EXISTS.',
        'A correlated lookup is conceptually evaluated for each outer row. The planner can choose another physical execution strategy. A grouped result joined back by its full key is often another way to express the same comparison.'
      ],
      example('Compare each employee with their team average', 'Return employees who earn strictly more than the mean pay of their own team, including their own pay in that mean.',
        sql(`
SELECT e.employee_id
FROM employees e
WHERE e.pay > (
    SELECT AVG(x.pay) FROM employees x WHERE x.team_id = e.team_id
)
ORDER BY e.employee_id;`),
        table('Conceptual comparison before the outer WHERE', 'employee_id|team_id|pay|team_average|keep', [[1,8,90,75,'yes'],[2,8,60,75,'no'],[3,9,100,100,'no']]),
        'Employee 1 qualifies. When using a correlated MAX(date) to find latest rows, an equality comparison keeps every tied row on that date. Choose a unique ordering instead when exactly one row per group is required.'
      )
    ),
    lesson('exists', 'EXISTS, NOT EXISTS, and Three-Valued Logic', true, [29, 104],
      'Test membership without multiplying the outer rows and reason about NULL safely.',
      [
        'EXISTS is TRUE when a subquery returns at least one row. NOT EXISTS is TRUE when it returns zero. Duplicate matches leave the answer unchanged, which is why these predicates express semi-joins and anti-joins.',
        'Comparisons against NULL normally produce UNKNOWN, and WHERE retains only TRUE. NOT IN can therefore reject nonmatching rows if any candidate is NULL. IS NULL tests for a missing value. IS NOT DISTINCT FROM treats two NULLs as equal when the business rule calls for it.'
      ],
      example('Find workshops with no booking', 'Workshops have IDs 1, 2, and 3. The booking list includes workshop 2 and one booking with a NULL workshop ID.',
        sql(`
SELECT w.id
FROM workshops w
WHERE NOT EXISTS (
    SELECT 1 FROM bookings b WHERE b.workshop_id = w.id
)
ORDER BY w.id;`),
        table('Predicate evaluation before WHERE', 'workshop_id|NOT EXISTS|NOT IN', [[1,'TRUE','UNKNOWN'],[2,'FALSE','FALSE'],[3,'TRUE','UNKNOWN']]),
        'The anti-join returns 1 and 3. The NULL booking matches no workshop under ordinary equality. Decide separately what a NULL outer key means if that key is nullable.'
      )
    ),
    lesson('sets', 'UNION, INTERSECT, and EXCEPT', true, [103, 122],
      'Combine or compare result sets with the required duplicate semantics.',
      [
        'Set operations match columns by position and require compatible types. UNION combines rows, INTERSECT keeps rows in both inputs, and EXCEPT removes matches from the left input. Without ALL, each output row appears at most once.',
        'With ALL, an input row appearing m times on the left and n times on the right contributes m+n copies to UNION ALL, min(m,n) to INTERSECT ALL, or max(m−n,0) to EXCEPT ALL. Set duplicate matching treats NULLs in the same positions as equal.'
      ],
      example('Compare expected and loaded quantities by row occurrence', 'Each repeated (sku, location) row represents an item. Find the occurrences still missing after the import.',
        table('Intermediate occurrence counts', 'sku|location|manifest|loaded|missing', [['A',null,3,1,2],['B','X',1,1,0],['C','Y',0,1,0]]),
        sql(`
SELECT sku, location FROM manifest
EXCEPT ALL
SELECT sku, location FROM loaded
ORDER BY sku, location NULLS LAST;`),
        'The output contains two copies of (A, NULL). Plain EXCEPT produces no rows on this input because every distinct manifest pair already appears in loaded. Reverse the comparison to see extra loaded rows.'
      )
    )
  ]),
  chapter('windows', 'Window Functions', 'Rank within groups, compare adjacent rows, and control rolling windows.', [
    lesson('top-n', 'ROW_NUMBER, RANK, and DENSE_RANK', true, [33, 78, 28],
      'Compare how the three ranking functions handle ties and choose the right one for a requirement.',
      [
        'A window function calculates a value for each input row and preserves the input grain. PARTITION BY starts a separate ranking for each department. ORDER BY inside OVER determines the ranking order. ORDER BY at the end of the query controls the display order.',
        table('How the ranking functions handle salaries 120, 120, 110, 110, 100, 90', 'function|tie rule|values in order', [
          ['ROW_NUMBER()', 'Give every row its own position', '1, 2, 3, 4, 5, 6'],
          ['RANK()', 'Share a position and leave gaps', '1, 1, 3, 3, 5, 6'],
          ['DENSE_RANK()', 'Share a position and advance by one for each distinct salary', '1, 1, 2, 2, 3, 4']
        ]),
        'For ROW_NUMBER, include a unique employee ID after salary so a tied row is chosen consistently. For RANK and DENSE_RANK, sort by salary alone inside OVER to keep employees on the same salary in the same peer group. You can still sort the final output by employee ID.',
        'Window functions are evaluated after WHERE. Compute the ranks in a CTE or subquery, then filter the result in the outer WHERE. The examples assume salary is non-NULL.'
      ],
      example('Top N per group', 'A hiring manager asks for the top three salaries in each department. Clarify whether they want up to three employees, third place including ties, or the top three distinct pay bands.',
        table('employees', 'department_id|employee_id|salary', [[10,11,120],[10,12,120],[10,13,110],[10,14,110],[10,15,100],[10,16,90],[20,21,115],[20,22,105]]),
        sql(`
SELECT department_id, employee_id, salary,
       ROW_NUMBER() OVER (
           PARTITION BY department_id ORDER BY salary DESC, employee_id
       ) AS row_no,
       RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place,
       DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
FROM employees
ORDER BY department_id, salary DESC, employee_id;`),
        table('Intermediate result before the top-three filter', 'department_id|employee_id|salary|row_no|place|band', [
          [10,11,120,1,1,1],[10,12,120,2,1,1],[10,13,110,3,3,2],[10,14,110,4,3,2],
          [10,15,100,5,5,3],[10,16,90,6,6,4],[20,21,115,1,1,1],[20,22,105,2,2,2]
        ]),
        'Department 10 returns 3, 4, or 5 employees depending on which column is filtered. Department 20 has only two employees, so every interpretation includes both.'
      ),
      example('ROW_NUMBER for up to three employees', 'Return the three highest-paid employees per department. If salary ties at the cutoff, prefer the smaller employee ID.',
        sql(`
WITH ranked AS (
    SELECT department_id, employee_id, salary,
           ROW_NUMBER() OVER (
               PARTITION BY department_id ORDER BY salary DESC, employee_id
           ) AS row_no
    FROM employees
)
SELECT department_id, employee_id, salary
FROM ranked WHERE row_no <= 3
ORDER BY department_id, salary DESC, employee_id;`),
        table('Employees returned', 'department_id|employee_id|salary', [[10,11,120],[10,12,120],[10,13,110],[20,21,115],[20,22,105]]),
        'Employees 13 and 14 have the same salary. Employee 13 has the smaller ID and occupies the last available position.'
      ),
      example('RANK for third place, including ties', 'Return everyone whose competition rank is at most three in their department.',
        sql(`
WITH ranked AS (
    SELECT department_id, employee_id, salary,
           RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place
    FROM employees
)
SELECT department_id, employee_id, salary, place
FROM ranked WHERE place <= 3
ORDER BY department_id, place, employee_id;`),
        table('Competition ranks returned', 'department_id|employee_id|salary|place', [[10,11,120,1],[10,12,120,1],[10,13,110,3],[10,14,110,3],[20,21,115,1],[20,22,105,2]]),
        'Two people share first place in department 10, so second place is skipped. Both people at 110 share third place.'
      ),
      example('DENSE_RANK for the top three distinct pay bands', 'Return everyone whose pay belongs to one of the three highest distinct salaries in their department.',
        sql(`
WITH ranked AS (
    SELECT department_id, employee_id, salary,
           DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
    FROM employees
)
SELECT department_id, employee_id, salary, band
FROM ranked WHERE band <= 3
ORDER BY department_id, band, employee_id;`),
        table('Pay bands returned', 'department_id|employee_id|salary|band', [[10,11,120,1],[10,12,120,1],[10,13,110,2],[10,14,110,2],[10,15,100,3],[20,21,115,1],[20,22,105,2]]),
        'The third distinct salary in department 10 is 100. For only the third distinct band, change the filter to band = 3. Department 20 has no third band.'
      )
    ),
    lesson('first-latest', 'Window Partitioning, Tie-Breakers, and DISTINCT ON', true, [23, 39, 123],
      'Design a deterministic ordering inside each entity and select one row or all tied rows.',
      [
        'PARTITION BY divides window input into independent groups and preserves their rows. For a unique choice, the ORDER BY inside OVER should describe the business preference and end with a stable unique key. An outer ORDER BY cannot change which row received row number 1.',
        'PostgreSQL DISTINCT ON keeps the first row for each key in the query order. Its expressions must match the leftmost ORDER BY expressions. An aggregate such as MAX(event_at) returns a timestamp. Joining that timestamp back can recover several tied rows.'
      ],
      example('Keep the latest imported event per account', 'For equal timestamps, prefer the greatest event ID.',
        table('Ranked candidates for account 7', 'event_id|event_at|latest rank|earliest rank', [[12,'10:00',3,1],[15,'11:00',2,2],[19,'11:00',1,3]]),
        sql(`
SELECT DISTINCT ON (account_id)
       account_id, event_id, event_at
FROM events
ORDER BY account_id, event_at DESC, event_id DESC;`),
        'This query keeps event 19 for account 7. To keep exactly the third event instead, number the rows with ascending timestamp and ascending ID, then filter row number 3 in an outer query.'
      )
    ),
    lesson('lag', 'LAG and LEAD', true, [62, 50],
      'Read adjacent observations and check whether the adjacent row belongs to the required period.',
      [
        'LAG reads a previous row in a window partition and LEAD reads a later row. Both default to an offset of one. When the offset runs beyond the partition, the default is NULL unless you provide another value.',
        'The window order defines adjacency. Duplicate sort keys need a tie-breaker if row identity matters. A previous recorded row can be several days or months earlier. Validate the preceding date or build a complete date series when the comparison must use the prior calendar period.'
      ],
      example('Compare March to February and April to March', 'Compute growth only when the immediately preceding calendar month exists.',
        sql(`
WITH adjacent AS (
    SELECT store_id, month_start, revenue,
           LAG(month_start) OVER (PARTITION BY store_id ORDER BY month_start) AS prev_month,
           LAG(revenue) OVER (PARTITION BY store_id ORDER BY month_start) AS prev_revenue
    FROM monthly_revenue
)
SELECT store_id, month_start,
       CASE WHEN prev_month = month_start - INTERVAL '1 month'
            THEN (revenue - prev_revenue)::numeric / NULLIF(prev_revenue, 0)
       END AS growth
FROM adjacent
ORDER BY store_id, month_start;`),
        table('Intermediate LAG output and a validated comparison', 'month|revenue|previous recorded month|growth', [['January',80,null,null],['March',100,'January',null],['April',110,'March',0.1]]),
        'March has no February comparison. April can compare with March. To label the following recorded month, use LEAD(month_start) with the same ordering.'
      )
    ),
    lesson('frames', 'Window Frames with ROWS, RANGE, and GROUPS', true, [85, 26, 117],
      'Choose whether a frame counts rows, ordering values, or peer groups.',
      [
        'PARTITION BY selects a group of rows. The frame selects which of those rows an aggregate can see for the current row. ROWS counts physical positions in window order. RANGE uses ordering values and includes equal-valued peers. GROUPS counts consecutive peer groups.',
        'A running SUM with ORDER BY and the default frame includes all peers through the current ordering value. For one increment per row, use an explicit ROWS frame and a unique ordering. LAST_VALUE uses the last row of the frame. Extend the frame to UNBOUNDED FOLLOWING when it should see the final row of the partition.'
      ],
      example('Compare a previous row with a previous calendar day', 'On sparse data, compare two rolling sums. One includes one previous event, and the other includes all events on the current and previous calendar days.',
        sql(`
SELECT entry_id, credit_day, credits,
       SUM(credits) OVER (
           PARTITION BY account_id ORDER BY credit_day, entry_id
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS by_row,
       SUM(credits) OVER (
           PARTITION BY account_id ORDER BY credit_day
           RANGE BETWEEN INTERVAL '1 day' PRECEDING AND CURRENT ROW
       ) AS by_day
FROM credits_ledger
ORDER BY account_id, credit_day, entry_id;`),
        table('Frame results for one account', 'entry_id|day|credits|by_row|by_day', [[1,'Jan 1',10,10,10],[2,'Jan 4',20,30,25],[3,'Jan 4',5,25,25]]),
        'For entry 2, the ROWS frame reaches Jan 1. The RANGE frame excludes Jan 1 and includes both Jan 4 entries. GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW with ORDER BY credit_day includes both date groups for Jan 4, giving 35.'
      )
    )
  ]),
  chapter('sequences', 'Sequences, CTEs, and Recursion', 'Find runs of dates, identify sessions, and build queries in stages.', [
    lesson('streaks', 'Date Arithmetic and Gaps and Islands', true, [41, 55],
      'Turn consecutive dates into a shared grouping key.',
      [
        'Gaps and islands describes runs of consecutive values separated by gaps. Deduplicate the target period first, such as one row per user and day. In a daily run, both the date and its row number increase by one, so subtracting the row number from the date gives a constant.',
        'The constant is a grouping key, not the first date of the run. Group by entity and grouping key, then use MIN, MAX, and COUNT to describe the run. For varying boundary rules, compare adjacent rows with LAG and number the runs with a cumulative sum.'
      ],
      example('Group a member’s consecutive visits', 'Identify the start, end, and length of each visiting streak.',
        sql(`
WITH days AS (
    SELECT DISTINCT member_id, visited_day FROM visits
), numbered AS (
    SELECT member_id, visited_day,
           visited_day - (ROW_NUMBER() OVER (
               PARTITION BY member_id ORDER BY visited_day
           ))::int AS island
    FROM days
)
SELECT member_id, MIN(visited_day) AS start_day, MAX(visited_day) AS end_day,
       COUNT(*) AS days
FROM numbered
GROUP BY member_id, island
ORDER BY member_id, start_day;`),
        table('One member after numbering distinct dates', 'visited_day|row number|island', [['2025-06-01',1,'2025-05-31'],['2025-06-02',2,'2025-05-31'],['2025-06-04',3,'2025-06-01'],['2025-06-05',4,'2025-06-01']]),
        'The output has two streaks of two days each. To work with consecutive months, use a numeric calendar key such as year × 12 + month before subtracting the row number.'
      )
    ),
    lesson('sessions', 'Sessionization with LAG and Cumulative SUM', true, [116, 63],
      'Assign a group number whenever an event meets the session reset condition.',
      [
        'Sessionization groups an ordered event stream according to a boundary rule. Use LAG to inspect the previous timestamp and assign a boundary flag. A cumulative SUM counts the boundaries encountered so far, producing a session number for each event.',
        'State whether a gap equal to the threshold starts a session. Give simultaneous events a deterministic ordering if their identities matter. Fetch enough preceding history to avoid treating the first event of a filtered slice as a fresh session by default.'
      ],
      example('Number sessions with a 30-minute threshold', 'Start a new session on the first event or when a gap is strictly greater than 30 minutes.',
        sql(`
WITH previous AS (
    SELECT *, LAG(event_at) OVER (
        PARTITION BY user_id ORDER BY event_at, event_id
    ) AS prev_at
    FROM events
), boundaries AS (
    SELECT *, CASE WHEN prev_at IS NULL OR event_at - prev_at > INTERVAL '30 minutes'
                   THEN 1 ELSE 0 END AS starts_session
    FROM previous
)
SELECT user_id, event_id,
       SUM(starts_session) OVER (
           PARTITION BY user_id ORDER BY event_at, event_id ROWS UNBOUNDED PRECEDING
       ) AS session_no
FROM boundaries
ORDER BY user_id, event_at, event_id;`),
        table('One user after LAG, flagging, and window SUM', 'event_at|prev_at|starts_session|session_no', [['09:00',null,1,1],['09:30','09:00',0,1],['10:01','09:30',1,2],['10:01','10:01',0,2]]),
        'Group by user_id and session_no to compute session start, end, and event count. The first two events are in the same session because the gap is exactly 30 minutes.'
      )
    ),
    lesson('cte', 'Common Table Expressions and Query Scope', true, [27, 108],
      'Name intermediate result sets and control the grain of each step.',
      [
        'WITH gives a query result a name within a statement. Later CTEs and the final query can refer to earlier named results. A subquery can express the same logic inline. A temporary table is a separate object that can be reused across statements in a session.',
        'Break a query at a change of grain, a new business rule, or a window calculation that needs an outer filter. A CTE does not guarantee materialization. In PostgreSQL, inspect the plan before choosing MATERIALIZED or NOT MATERIALIZED for performance.'
      ],
      example('Rank workshops after aggregating ticket sales', 'Find the two highest-revenue workshops in each track, resolving ties by the lower workshop ID.',
        sql(`
WITH workshop_totals AS (
    SELECT track_id, workshop_id, SUM(revenue) AS total
    FROM sales GROUP BY track_id, workshop_id
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (
        PARTITION BY track_id ORDER BY total DESC, workshop_id
    ) AS rn
    FROM workshop_totals
)
SELECT track_id, workshop_id, total FROM ranked
WHERE rn <= 2
ORDER BY track_id, rn;`),
        table('Output of ranked for one track', 'track_id|workshop_id|total|rn', [[1,7,110,1],[1,9,80,2],[1,8,55,3]]),
        'The first CTE produces one row per track and workshop. The second preserves that grain and adds a rank. The final filter keeps workshops 7 and 9. Ranking the original sales would compare individual ticket rows.'
      )
    ),
    lesson('recursive', 'Recursive CTEs, Anchors, and Termination', false, [113],
      'Define a starting row, a recursive step, and the condition that ends a traversal.',
      [
        'WITH RECURSIVE combines an anchor with a recursive term. The anchor seeds the result. Each recursive iteration uses the rows produced by the previous iteration to find new rows. The query stops when the working set is empty.',
        'UNION ALL retains every path. UNION removes duplicate result rows, but adding depth or path columns can make repeated visits distinct. In a graph with cycles, track visited nodes in a path or use a cycle-detection clause.'
      ],
      example('Walk an employee hierarchy', 'Return every report below manager 10 and the number of reporting links from that manager.',
        sql(`
WITH RECURSIVE team(employee_id, depth) AS (
    SELECT employee_id, 0 FROM employees WHERE employee_id = 10
    UNION ALL
    SELECT e.employee_id, t.depth + 1
    FROM employees e JOIN team t ON e.manager_id = t.employee_id
)
SELECT employee_id, depth FROM team WHERE depth > 0
ORDER BY depth, employee_id;`),
        table('Rows produced by iteration', 'iteration|employee_id|manager_id|depth', [[0,10,null,0],[1,20,10,1],[1,30,10,1],[2,40,20,2]]),
        'The output includes 20 and 30 at depth 1 and 40 at depth 2. Manager 10 is an anchor used to start traversal. An acyclic employee tree terminates at employees who have no reports.'
      )
    )
  ]),
  chapter('performance', 'Query Rewrites, Execution Plans, and Partitioning', 'Preserve query results, then evaluate the execution plan.', [
    lesson('rewrites', 'Indexable Predicates and Query Equivalence', true, [119, 108],
      'Rewrite predicates to support available access paths while preserving the same rows.',
      [
        'An indexable predicate can use an index search condition. A direct equality or range on the indexed column often gives the planner that option. Wrapping a column in a function may require a matching expression index. The planner can still choose a sequential scan based on estimated cost.',
        'Check equivalent rewrites with EXCEPT ALL in both directions. It detects differences in duplicates as well as distinct rows. Test ordering separately if it is part of the contract.'
      ],
      example('Rewrite a monthly timestamp filter', 'Filter the March 2025 rows from an occurred_at timestamp column with a plain B-tree index.',
        sql(`
-- Original predicate
WHERE DATE_TRUNC('month', occurred_at) = TIMESTAMP '2025-03-01'

-- Range predicate
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01'`),
        table('Both predicates on timestamp without time zone', 'occurred_at|original|range', [
          ['2025-02-28 23:59:59.999','excluded','excluded'],['2025-03-01 00:00','included','included'],
          ['2025-03-31 23:59:59.999','included','included'],['2025-04-01 00:00','excluded','excluded']
        ]),
        'The range predicate allows an index search over occurred_at. Compare plans with real data before claiming the rewrite is faster. Build time zone-aware bounds first if the timestamp is an instant and the business month is local.'
      )
    ),
    lesson('plans', 'EXPLAIN, Scan Types, and Multicolumn Indexes', true, [119, 115],
      'Read estimates, actual rows, loops, and buffer usage before choosing an index.',
      [
        'EXPLAIN shows the proposed plan and estimates. EXPLAIN (ANALYZE, BUFFERS) executes the query and records actual rows, loops, and buffer activity. A sequential scan reads table pages, an index scan uses index entries to find rows, and a bitmap scan collects row locations before fetching heap pages.',
        'Inspect the node where estimated rows first diverge from actual rows. Actual rows and times are per-loop averages when a node runs repeatedly. PostgreSQL planner cost is a relative unit. Buffer and timing comparisons use representative queries and data.'
      ],
      example('Investigate repeated joins on an event report', 'A report with a device filter and a time range is slower than expected. Inspect the plan before changing indexes.',
        sql(`
EXPLAIN (ANALYZE, BUFFERS)
SELECT e.event_id, d.region
FROM events e JOIN devices d USING (device_id)
WHERE e.device_id = 12 AND e.occurred_at >= TIMESTAMP '2025-04-01';`),
        table('Illustrative plan excerpt', 'plan node|estimated rows|actual rows per loop|loops', [['Seq Scan on events',500,120000,1],['Index Scan on devices',1,1,120000],['Nested Loop',500,120000,1]]),
        'The scan estimate of 500 is far below the 120,000 qualifying rows. The inner node runs once per outer row in this plan. Check the statistics and the data distribution. An index on (device_id, occurred_at) gives an equality prefix and a range on the next key. Compare the resulting plan and results before keeping it.'
      )
    ),
    lesson('partitions', 'Partition Pruning and Planner Statistics', false, [119, 121],
      'Distinguish skipping partitions from finding rows within one partition.',
      [
        'Range partitioning assigns rows to child tables by key bounds. Partition pruning discards children that cannot satisfy the predicate. An index can then help find qualifying rows within a selected child. Planner statistics help estimate selectivity and choose a scan or join strategy.',
        'For direct range predicates, check child scans and removed subplans in EXPLAIN. A large load can make estimates diverge from the current data distribution. ANALYZE refreshes optimizer statistics.'
      ],
      example('Read only the March event partition', 'Events are range-partitioned by occurred_at with monthly, half-open bounds.',
        sql(`
EXPLAIN
SELECT COUNT(*) FROM device_events
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01';`),
        table('Partitions that can satisfy the filter', 'partition|bounds|candidate', [['February','[Feb 1, Mar 1)','no'],['March','[Mar 1, Apr 1)','yes'],['April','[Apr 1, May 1)','no']]),
        'Only the March partition needs a scan. A sequential scan inside March can be appropriate because the filter covers the whole partition. The exercises check query results. Read a plan on a partitioned table to verify pruning.'
      )
    )
  ]),
  chapter('analytics', 'Retention, Funnels, Cohorts, and Rolling Metrics', 'Define the population, time windows, and reporting dates before writing SQL.', [
    lesson('retention', 'Cohort Eligibility and Retention Windows', true, [102, 49],
      'Choose the population, return event, observation window, and counting unit.',
      [
        'A retention denominator is the eligible starting cohort. The numerator counts members who satisfy a return condition. Day-7 point retention uses activity exactly seven calendar days later. Activity at least once from day 1 through day 7 is a different metric.',
        'Evaluate the return condition once per member to avoid double counting repeated events. Restrict the denominator to members who have had the full observation window when comparing cohorts. Use the same time zone for signup and return dates.'
      ],
      example('Compute mature Day-7 retention', 'Activity is complete through June 9. For each cohort with seven elapsed calendar days, count members who used the product on Day 7.',
        sql(`
WITH eligible AS (
    SELECT user_id, signup_day
    FROM signups WHERE signup_day + 7 <= DATE '2025-06-09'
), flags AS (
    SELECT e.*, EXISTS (
        SELECT 1 FROM activity a
        WHERE a.user_id = e.user_id AND a.active_day = e.signup_day + 7
    ) AS returned_d7
    FROM eligible e
)
SELECT signup_day, COUNT(*) FILTER (WHERE returned_d7) AS returned,
       COUNT(*) AS eligible
FROM flags GROUP BY signup_day ORDER BY signup_day;`),
        table('Intermediate flags at member grain', 'user_id|signup_day|days with activity|returned_d7', [[1,'Jun 1','0, 7, 7, 9',true],[2,'Jun 1','0, 6',false],[3,'Jun 2','7',true]]),
        'The June 1 rate is 1/2 and the June 2 rate is 1/1. Repeated activity on Day 7 leaves the flag unchanged. June 3 signups are still ineligible.'
      )
    ),
    lesson('funnel', 'Ordered Event Matching and LATERAL Joins', true, [101, 62],
      'Match each funnel step relative to the preceding qualifying event.',
      [
        'A funnel specifies a counting unit, an ordered sequence of events, and a conversion window. A LATERAL subquery can reference the current row on its left. LEFT JOIN LATERAL preserves that row when the next stage is missing.',
        'Choose an anchor rule before matching events. A first-view funnel and a funnel that accepts any qualifying view can produce different results, especially when there is a deadline. Define whether equal timestamps can be ordered by a secondary event ID.'
      ],
      example('Measure conversion after each user’s first view', 'Find a cart and purchase in order within one hour of the first view. Require strictly increasing timestamps.',
        sql(`
WITH first_view AS (
    SELECT user_id, MIN(event_at) AS viewed_at
    FROM events WHERE kind = 'view' GROUP BY user_id
)
SELECT v.user_id, v.viewed_at, c.cart_at, p.paid_at
FROM first_view v
LEFT JOIN LATERAL (
    SELECT MIN(event_at) AS cart_at FROM events
    WHERE user_id = v.user_id AND kind = 'cart'
      AND event_at > v.viewed_at AND event_at < v.viewed_at + INTERVAL '1 hour'
) c ON TRUE
LEFT JOIN LATERAL (
    SELECT MIN(event_at) AS paid_at FROM events
    WHERE user_id = v.user_id AND kind = 'purchase'
      AND event_at > c.cart_at AND event_at < v.viewed_at + INTERVAL '1 hour'
) p ON TRUE
ORDER BY v.user_id;`),
        table('Intermediate paths before counting funnel steps', 'user_id|viewed_at|cart_at|paid_at', [[1,'09:00','09:10','09:30'],[2,'09:05','09:20',null],[3,'09:08',null,null]]),
        'The step counts are 3, 2, and 1. A purchase before the cart contributes to neither purchase count nor conversion. With one common deadline and no extra cart rules, the earliest eligible cart gives each user the widest remaining purchase window.'
      )
    ),
    lesson('cohorts', 'Calendar Spines, Cohort Age, and Zero Filling', true, [98, 107, 121],
      'Build a complete calendar before calculating row-based calendar metrics.',
      [
        'A date spine has one row for each expected reporting date. CROSS JOIN with entities if each needs its own calendar. Aggregate activity to the spine grain before joining to prevent duplicates. Fill missing observed dates with zero only when absence means no activity.',
        'Cohort age is the offset from a member’s starting period, such as calendar months since signup. Count distinct members at cohort and age grain. Keep incomplete future periods distinct from complete observed periods with zero activity.'
      ],
      example('Compute a three-day rolling sum with missing dates', 'Record zero revenue on dates with no receipts. Use a calendar that starts early enough to cover the reporting window.',
        sql(`
WITH calendar AS (
    SELECT d::date AS day
    FROM GENERATE_SERIES(DATE '2025-03-01', DATE '2025-03-04', INTERVAL '1 day') AS d
), daily AS (
    SELECT received_day AS day, SUM(amount) AS revenue FROM receipts
    GROUP BY received_day
)
SELECT c.day, COALESCE(s.revenue, 0) AS revenue,
       SUM(COALESCE(s.revenue, 0)) OVER (
           ORDER BY c.day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS rolling_revenue
FROM calendar c LEFT JOIN daily s USING (day)
ORDER BY c.day;`),
        table('After joining the daily totals and applying the frame', 'day|observed receipts|revenue|3-day sum', [['Mar 1',1,10,10],['Mar 2',0,0,10],['Mar 3',2,7,17],['Mar 4',1,2,9]]),
        'Here the observation period begins on March 1, so early rows use the available dates. For a reporting slice of a longer history, calculate the window before filtering the output dates.'
      )
    )
  ]),
  chapter('metrics', 'Experiment and Business Metrics', 'Make counting units, attribution windows, and denominators explicit.', [
    lesson('experiments', 'Assignment Grain and Event Attribution', false, [114],
      'Convert an experiment’s event log into one outcome row per assigned unit.',
      [
        'The assignment grain is the unit randomized, such as one user. Primary intent-to-treat counts use the original assignment and retain assigned users who did not act. Attribution rules match actions to the assignment and its observation window.',
        'An outcome metric measures the intended change. A guardrail tracks something the experiment should protect, such as support requests or refunds. Aggregating at the assignment grain prevents users with many events from receiving extra weight.'
      ],
      example('Compare conversion and support volume by assigned variant', 'For each assigned user, set converted to 1 if they purchased within the observation window and tally their support tickets.',
        table('Intermediate assignment-level outcomes', 'user_id|variant|purchases|converted|support tickets', [[1,'A',2,1,1],[2,'A',0,0,0],[3,'B',1,1,3],[4,'B',0,0,0]]),
        sql(`
SELECT variant, COUNT(*) AS assigned,
       AVG(converted::numeric) AS conversion,
       AVG(support_tickets::numeric) AS tickets_per_user
FROM user_outcomes GROUP BY variant
ORDER BY variant;`),
        table('Variant-level measurements', 'variant|assigned|conversion|tickets_per_user', [['A',2,0.5,0.5],['B',2,0.5,1.5]]),
        'Conversion is equal in this data. The support guardrail differs. Reporting these values is the aggregation step. Estimating uncertainty or significance requires a separate statistical analysis.'
      )
    ),
    lesson('business-metrics', 'Metric Grain, Distinct Counts, and Safe Denominators', true, [118, 86],
      'Define numerator and denominator at the same entity and reporting grain.',
      [
        'Specify the entity, eligibility condition, event window, and reporting grain. For an entity rate, repeated qualifying events should count once per entity. Convert events to a flag per entity or use distinct counts over the eligible keys.',
        'A measured zero has eligible rows and an empty numerator. An undefined rate has an empty denominator. Retain those groups when the report requires them, then use NULLIF to avoid division by zero.'
      ],
      example('Report cancellations by market', 'Include all markets. Count each order at most once even if it has repeated cancellation events.',
        table('Intermediate order-level flags', 'market_id|order_id|cancellation events|is_cancelled', [['A',11,3,true],['A',12,0,false],['B',21,0,false]]),
        sql(`
SELECT m.market_id,
       COUNT(o.order_id) FILTER (WHERE o.is_cancelled)::numeric
           / NULLIF(COUNT(o.order_id), 0) AS cancellation_rate
FROM markets m LEFT JOIN order_flags o USING (market_id)
GROUP BY m.market_id
ORDER BY m.market_id;`),
        table('Final metrics including a market with no orders', 'market_id|cancellation_rate', [['A',0.5],['B',0],['C',null]]),
        'Market A contributes one cancelled order to the numerator, even though the source contains three cancellation events. Market C stays in the result with an undefined rate.'
      )
    )
  ]),
  chapter('engineering', 'Data Engineering SQL Patterns', 'Build repeatable transformations and preserve history.', [
    lesson('quality', 'Business Keys, Deterministic Deduplication, and Data Checks', true, [105, 123, 115],
      'Define what makes two rows duplicates and decide which version survives.',
      [
        'A business key identifies a record at its declared grain. Duplicate tests group by the entire key and check HAVING COUNT(*) > 1. A uniqueness test and a NULL-key test answer different questions. A foreign-key quality check usually matches each child key with NOT EXISTS against the parent.',
        'Deduplication needs a survivorship rule such as greatest ingestion timestamp, then greatest unique row ID. Normalize keys only when the business considers those representations equivalent. Otherwise normalization can collapse valid records.'
      ],
      example('Retain the latest contact version by normalized email', 'Assume surrounding spaces and case are immaterial, and send blank or missing email keys to a separate quality stream.',
        sql(`
WITH normalized AS (
    SELECT row_id, NULLIF(LOWER(TRIM(email)), '') AS email_key, ingested_at
    FROM contact_import
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (
        PARTITION BY email_key ORDER BY ingested_at DESC, row_id DESC
    ) AS rn
    FROM normalized WHERE email_key IS NOT NULL
)
SELECT row_id, email_key FROM ranked WHERE rn = 1 ORDER BY email_key;`),
        table('Intermediate ranked rows', 'row_id|email_key|ingested_at|rn', [[12,'a@example.com','10:00',2],[19,'a@example.com','10:00',1],[33,'b@example.com','11:00',1]]),
        'Rows 19 and 33 survive. Check source and target row counts and business totals at the same grain when reconciling a load. Equal totals can still hide missing or duplicated keys.'
      )
    ),
    lesson('incremental', 'Watermarks, Composite Cursors, and Idempotency', true, [110, 111],
      'Resume batches safely and make reruns converge to the same result.',
      [
        'A watermark records the greatest successfully processed position in a source stream. Prefer a monotonic source sequence when available. A timestamp paired with a unique ID breaks timestamp ties during ordered pagination.',
        'Idempotency means reprocessing the same input has the same final effect. A checkpoint must advance only after durable success. If late rows can arrive with timestamps below the checkpoint, use an ordered source log or an explicit lookback and a key-based upsert.'
      ],
      example('Resume an export inside a tied timestamp', 'The last successful position is (10:00, 42). Read strictly later positions first.',
        sql(`
SELECT updated_at, change_id
FROM changes
WHERE (updated_at, change_id) > (TIMESTAMP '2025-01-20 10:00:00', 42)
ORDER BY updated_at, change_id;`),
        table('Candidate rows with all timestamps on January 20', 'updated_at|change_id|eligible', [['09:59',99,'no'],['10:00',41,'no'],['10:00',43,'yes'],['10:01',12,'yes']]),
        'The tuple comparison uses timestamp first and ID second. A predicate using only updated_at > 10:00 would drop change 43. A source partition or tenant usually needs its own checkpoint.'
      )
    ),
    lesson('cdc', 'Change Data Capture, MERGE, and UPSERT', true, [111, 122],
      'Apply inserts, updates, and deletes in source order and handle repeated delivery.',
      [
        'Change data capture records operations against source keys. Order by source sequence within a key. If updates carry full after-images, the last event per key describes its final state. Partial updates can require replay or a merge of the changed fields.',
        'An upsert inserts a new key or updates an existing key. PostgreSQL INSERT … ON CONFLICT uses a unique constraint or index. MERGE supports conditional actions including deletes. Prepare at most one applicable source row per target key. Preserve the last applied sequence, including tombstones if older events could otherwise resurrect deleted rows.'
      ],
      example('Build the application batch from a CDC log', 'Keep the latest full-image change for each account. Preserve operation D so the applying stage sees the deletion.',
        sql(`
SELECT DISTINCT ON (account_id) account_id, source_seq, op, balance
FROM account_events
ORDER BY account_id, source_seq DESC;`),
        table('Latest operation after batch compaction', 'account_id|events in source order|latest op|intended effect', [[1,'I(20), U(25)','U','write 25'],[2,'I(50), D','D','apply deletion'],[3,'D, I(10)','I','write 10']]),
        'Keeping only active rows from the compacted batch answers a snapshot-style question. Applying changes to an existing table needs the delete signal too. Compare the incoming sequence to the last applied sequence when replay is possible.'
      )
    ),
    lesson('scd', 'SCD Type 2, NULL-Safe Comparisons, and Temporal Joins', true, [112, 109],
      'Preserve historical versions, detect changes, and join facts to the version valid at event time.',
      [
        'A Type 2 dimension stores one row per version, identified by a version key and a natural entity key. Each version is valid from its start through its exclusive end. The current row can use NULL for an open end. Close the old version and insert the new one atomically.',
        'Compare nullable attributes with IS DISTINCT FROM to detect changes between NULL and a value while treating two NULLs as unchanged. Validate that intervals do not overlap and that at most one row is current per entity.'
      ],
      example('Find the customer region at purchase time', 'Return each purchase with the customer region valid at the purchase timestamp, preserving purchases whose dimension version has not arrived.',
        table('customer_dim', 'customer_id|region|valid_from|valid_to', [[7,'East','2025-01-01','2025-07-01'],[7,'West','2025-07-01',null]]),
        sql(`
SELECT f.purchase_id, d.region
FROM purchases f LEFT JOIN customer_dim d
  ON f.customer_id = d.customer_id
 AND f.transaction_at >= d.valid_from
 AND (d.valid_to IS NULL OR f.transaction_at < d.valid_to)
ORDER BY f.purchase_id;`),
        table('Result at the history boundary', 'purchase_id|customer_id|transaction day|region', [[101,7,'2025-06-30','East'],[102,7,'2025-07-01','West'],[103,9,'2025-07-01',null]]),
        'The exclusive end prevents the July 1 purchase from matching both versions. If a correction arrives inside a historical interval, a backfill may need to split the interval and revalidate affected fact matches.'
      )
    )
  ])
];

const related = {
  select: [4, 19, 21, 74],
  dates: [6, 15, 38, 46, 60, 74, 82, 88, 91],
  'join-types': [9, 34, 47, 56, 67, 69, 72, 73, 75, 77, 81, 95, 106],
  'join-filter': [29, 44, 69, 75, 81, 118, 121],
  'join-fanout': [44, 69, 71, 96, 118],
  intervals: [58, 82, 109, 114],
  groups: [5, 6, 7, 8, 9, 17, 20, 21, 22, 40, 45, 64, 66, 68, 70, 75, 99],
  ratios: [5, 12, 13, 18, 25, 29, 47, 48, 61, 71, 74, 80, 83, 84, 118],
  distributions: [45, 52],
  scalar: [17, 24, 46, 64, 67, 70, 76, 79, 97],
  exists: [2, 3, 4, 35, 44, 48, 67, 70, 81, 93, 97, 105, 121],
  sets: [31, 53, 77, 97, 115],
  'top-n': [7, 19, 24, 27, 38, 40, 56, 68, 93],
  'first-latest': [23, 30, 36, 39, 42, 43, 46, 79, 87],
  lag: [37, 42, 59, 60, 63, 88, 89, 94],
  frames: [30, 31, 51, 52, 57, 85, 91, 107],
  streaks: [54, 59, 100],
  sessions: [59, 100],
  cte: [1, 16, 20, 34, 37, 38, 66, 68, 76, 96],
  recursive: [95],
  rewrites: [3, 76, 97, 121],
  plans: [120],
  partitions: [],
  retention: [42, 53, 61, 92, 94, 98],
  funnel: [29, 61, 92, 101, 114],
  cohorts: [58, 60, 82, 88, 91, 94, 102, 124],
  experiments: [61, 92, 118],
  'business-metrics': [14, 18, 71, 83, 84, 92, 114, 124],
  quality: [8, 16, 30, 44, 63, 104, 106],
  incremental: [120, 123],
  cdc: [112, 115],
  scd: [53, 124]
};

export const topics = chapters.flatMap(({ id, parts }, chapterIndex) =>
  parts.map((part, index) => ({
    ...part,
    chapterId: id,
    number: (chapterIndex + 1) + '.' + (index + 1),
    practice: [...new Set([...part.learn, ...related[part.id]])].sort((a, b) => a - b)
  }))
);
