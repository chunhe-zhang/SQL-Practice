const table = (title, columns, rows) => ({ title, columns: columns.split('|'), rows });
const sql = text => ({ sql: text });
const lesson = (id, title, required, learn, blocks) => ({
  id, title, required, learn, blocks, summary: blocks[0]
});
const chapter = (id, title, summary, parts) => ({ id, title, summary, parts });

export const chapters = [
  chapter('fundamentals', 'SQL Foundations', 'A compact refresher on selecting, filtering, and ordering rows.', [
    lesson('select', 'SELECT, WHERE, ORDER BY, and LIMIT', false, [7, 120], [
      'Read a query as a sequence of transformations. FROM identifies the input, WHERE filters rows, SELECT produces the requested columns, ORDER BY sorts the output, and LIMIT caps the number of rows.',
      table('tickets', 'ticket_id|team_id|priority', [[10,8,5],[12,9,9],[13,8,5],[14,8,4]]),
      sql('SELECT ticket_id, priority\nFROM tickets\nWHERE team_id = 8\nORDER BY priority DESC, ticket_id\nLIMIT 2;'),
      table('After WHERE, before LIMIT', 'ticket_id|priority', [[10,5],[13,5],[14,4]]),
      'Return tickets 10 and 13. A unique tie-breaker makes the order deterministic. With a descending priority and an ascending ID, the next page after (5, 13) starts with priority < 5 OR (priority = 5 AND ticket_id > 13).',
      'AS names an output column. DISTINCT removes duplicates across the selected columns. CASE WHEN evaluates its branches in order. Use an explicit ELSE when unmatched rows should have a value. LOWER(TRIM(email)) can normalize text; confirm that case and surrounding spaces are irrelevant before using the result as a key.'
    ]),
    lesson('dates', 'Dates, Timestamps, and Half-Open Ranges', true, [10, 119], [
      'For timestamp filters, use an inclusive start and an exclusive end. This avoids guessing the precision of the last timestamp of a day or month.',
      sql("WHERE event_at >= TIMESTAMP '2025-03-01'\n  AND event_at <  TIMESTAMP '2025-04-01'"),
      table('Rows evaluated by the March filter', 'event_at|included', [['2025-02-28 23:59:59.999','no'],['2025-03-01 00:00:00','yes'],['2025-03-31 23:59:59.999','yes'],['2025-04-01 00:00:00','no']]),
      'For timestamptz, build the boundaries in the business time zone. When making daily buckets, convert to the business time zone before casting to date. Use date_trunc to label calendar groups and an explicit date range to select source rows.'
    ]),
  ]),
  chapter('joins', 'Joins and Join Types', 'Control matching, missing rows, and the grain of a joined result.', [
    lesson('join-types', 'INNER, LEFT, FULL, SELF, and CROSS JOIN', true, [11, 53], [
      'State the output grain and which rows must survive. INNER JOIN keeps matching pairs. LEFT JOIN keeps every left row and fills right-side columns with NULL for an unmatched row. FULL JOIN also retains unmatched right rows.',
      table('Orders', 'order_id|customer_id', [[11,1],[12,1],[14,3]]),
      sql('SELECT c.customer_id, o.order_id\nFROM customers c LEFT JOIN orders o USING (customer_id);'),
      table('LEFT JOIN when customers contain IDs 1 and 2', 'customer_id|order_id', [[1,11],[1,12],[2,null]]),
      'For these inputs, INNER JOIN would keep the two customer-1 rows. FULL JOIN would add customer 3 and order 14. RIGHT JOIN is the mirror of LEFT JOIN.',
      'A self join uses separate aliases for two roles in one table, such as employee and manager. CROSS JOIN creates every combination and is useful for building a store-by-date reporting grid.'
    ]),
    lesson('join-filter', 'LEFT JOIN Filters and Missing Matches', true, [65, 3], [
      'A match condition on the right-side table belongs in ON when every left row must survive. WHERE runs after the join, so a test on a NULL-extended right-side row usually evaluates to UNKNOWN.',
      sql("SELECT c.id, COUNT(o.id) AS paid_orders\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'\nGROUP BY c.id;"),
      table('Before GROUP BY when customer 2 has only a pending order', 'c.id|o.id|o.status', [[1,11,'paid'],[2,null,null]]),
      'Customer 2 has zero paid orders. Moving the status test to WHERE drops that customer. COUNT(o.id) counts matches when the order ID is non-NULL on every real order. COUNT(*) would count the placeholder row.'
    ]),
    lesson('join-fanout', 'Join Fanout and Multiple Fact Tables', true, [108, 115], [
      'Before joining, ask how many rows each side can have for a key. Joining two item lines to two payments produces four rows for one order.',
      table('Joined rows before aggregation', 'line_id|quantity|payment_id|amount', [[1,2,41,60],[1,2,42,40],[2,1,41,60],[2,1,42,40]]),
      'The correct totals are 3 units and 100 paid. A SUM after this join returns 6 and 200. SUM(DISTINCT amount) also fails when two legitimate payments have the same amount.',
      sql("WITH item_totals AS (\n  SELECT order_id, SUM(quantity) AS units FROM items GROUP BY order_id\n), payment_totals AS (\n  SELECT order_id, SUM(amount) AS paid FROM payments GROUP BY order_id\n)\nSELECT o.order_id, COALESCE(i.units, 0) AS units, COALESCE(p.paid, 0) AS paid\nFROM orders o\nLEFT JOIN item_totals i USING (order_id)\nLEFT JOIN payment_totals p USING (order_id);"),
      table('After reducing both inputs to order grain', 'order_id|units|paid', [[10,3,100],[11,0,0]])
    ]),
    lesson('intervals', 'Non-Equi Joins and Overlapping Intervals', true, [90, 124], [
      'Intervals [start, end) overlap when A.start < B.end and B.start < A.end. At a shared endpoint there is no overlap. Decide how to represent an open end before comparing it.',
      table('Compared with [10:00, 11:00)', 'candidate interval|overlap', [['[09:45, 10:15)','yes'],['[11:00, 12:00)','no'],['[10:30, open)','yes']]),
      sql('ON a.resource_id = b.resource_id\nAND a.id < b.id\nAND (b.ends_at IS NULL OR a.starts_at < b.ends_at)\nAND (a.ends_at IS NULL OR b.starts_at < a.ends_at)'),
      'Use a strict ID inequality for unordered pairs. Use a.id <> b.id when the result needs a count for each row and each pair must contribute in both directions.'
    ])
  ]),
  chapter('aggregation', 'Aggregations, GROUP BY, and HAVING', 'Define reporting grain and compute counts, ratios, and distributions.', [
    lesson('groups', 'Group Grain, HAVING, and Multi-Stage Counts', true, [1, 16], [
      'WHERE selects input rows. GROUP BY produces one result row per grouping key. HAVING selects whole groups after aggregation.',
      table('Input order rows', 'customer_id|order_id|status', [[1,10,'paid'],[1,11,'paid'],[2,12,'pending'],[3,13,'paid']]),
      sql("SELECT customer_id, COUNT(*) AS paid_count\nFROM orders\nWHERE status = 'paid'\nGROUP BY customer_id\nHAVING COUNT(*) >= 2;"),
      table('Groups after WHERE, before HAVING', 'customer_id|paid_count', [[1,2],[3,1]]),
      'Only customer 1 remains. A histogram needs a second grouping step. First produce one row per customer with its count, then group those rows by their count. Start with the customer table if the zero bucket must exist.'
    ]),
    lesson('ratios', 'Conditional Aggregation, Ratios, and Pivoting', true, [14, 80, 86], [
      'Put each metric condition inside its aggregate when multiple metrics share a group. Use FILTER for independent counts and CASE for conditional measures.',
      sql("SELECT store_id,\n       COUNT(*) FILTER (WHERE kind = 'sale') AS sales,\n       COUNT(*) FILTER (WHERE kind = 'view') AS views\nFROM events GROUP BY store_id;"),
      table('After conditional counts', 'store_id|sales|views|sales per view', [[1,2,8,0.25],[2,0,4,0],[3,1,0,null]]),
      'Calculate sales::numeric / NULLIF(views, 0). Zero views leaves the rate undefined. A weighted rate uses SUM(numerator) / SUM(denominator) at the new grain. Averaging percentages gives small and large groups equal influence.',
      'A pivot uses one conditional aggregate per output column. For example MAX(address) FILTER (WHERE role = \'billing\') selects a billing address when each facility and role has at most one address.'
    ]),
    lesson('distributions', 'Median and Frequency Tables', false, [32, 57], [
      'A median is the middle sorted observation, or the average of the two central observations when the count is even. PostgreSQL PERCENTILE_CONT(0.5) handles raw observations. A frequency table stores each value once with a count.',
      table('Convert a frequency table into position ranges', 'wait|frequency|first_position|last_position', [[2,2,1,2],[5,3,3,5],[12,1,6,6]]),
      sql('SUM(frequency) OVER (ORDER BY wait ROWS UNBOUNDED PRECEDING) AS last_position'),
      'For six observations, positions 3 and 4 both belong to wait 5. Find both positions using the cumulative counts, then average the two values. Taking the median of just the distinct waits discards their frequencies.'
    ])
  ]),
  chapter('subqueries', 'Subqueries, NULL, and Set Operations', 'Compare rows with groups, test membership, and handle missing values.', [
    lesson('scalar', 'Scalar and Correlated Subqueries', true, [43, 87], [
      'A scalar subquery returns one value. A correlated subquery references a column from the outer row. To compare each employee against their own team, correlate on team_id.',
      sql('SELECT e.employee_id\nFROM employees e\nWHERE e.pay > (SELECT AVG(x.pay) FROM employees x WHERE x.team_id = e.team_id);'),
      table('Conceptual comparison before filtering', 'employee_id|team_id|pay|team_average|keep', [[1,8,90,75,'yes'],[2,8,60,75,'no'],[3,9,100,100,'no']]),
      'An aggregate without GROUP BY produces one row even on empty input. AVG then returns NULL. For grouped comparisons, an equivalent rewrite can calculate one row per team and join it back. A MAX(date) comparison can return multiple rows tied on the latest date.'
    ]),
    lesson('exists', 'EXISTS, NOT EXISTS, and NULL Traps', true, [29, 104], [
      'EXISTS asks whether any matching row exists. Duplicate matches do not duplicate the outer row. NOT EXISTS keeps an outer row if it has no match.',
      table('Given a booking list containing workshop_id 2 and NULL', 'workshop_id|NOT EXISTS with equality|NOT IN', [[1,'TRUE','UNKNOWN'],[2,'FALSE','FALSE'],[3,'TRUE','UNKNOWN']]),
      sql('SELECT w.id FROM workshops w\nWHERE NOT EXISTS (SELECT 1 FROM bookings b WHERE b.workshop_id = w.id);'),
      'WHERE keeps only TRUE. Use IS NULL to find missing values and IS NOT DISTINCT FROM when two NULLs should match. Decide explicitly how a NULL outer key should behave. COALESCE supplies a fallback when the business rule allows it.'
    ]),
    lesson('sets', 'UNION, INTERSECT, and EXCEPT', true, [103, 122], [
      'Set operations align output columns by position and require compatible types. UNION combines rows, INTERSECT keeps common rows, and EXCEPT subtracts rows. Without ALL, those operations remove duplicates.',
      table('Row A occurs three times in the left query and once in the right query', 'operation|copies of A', [['UNION ALL',4],['UNION',1],['INTERSECT ALL',1],['EXCEPT',0],['EXCEPT ALL',2]]),
      sql('SELECT sku, location FROM manifest\nEXCEPT ALL\nSELECT sku, location FROM loaded;'),
      'Use EXCEPT ALL when row multiplicity matters. NULLs in corresponding positions compare as equal for set deduplication and matching. When reconciling two tables you may need both directions to identify missing and extra rows.'
    ])
  ]),
  chapter('windows', 'Window Functions', 'Rank within groups, compare adjacent rows, and control rolling windows.', [
    lesson('top-n', 'Top N per Group and Nth Highest Salary', true, [33, 28, 24], [
      'First decide whether the requirement is N rows, N ranking positions including ties, or N distinct values. For an exact row count, use ROW_NUMBER with a unique tie-breaker.',
      table('Three salaries in one department', 'employee|salary|ROW_NUMBER|RANK|DENSE_RANK', [['Amy',100,1,1,1],['Bo',100,2,1,1],['Cai',90,3,3,2]]),
      sql('WITH ranked AS (\n  SELECT employee_id, department_id, salary,\n         ROW_NUMBER() OVER (PARTITION BY department_id\n           ORDER BY salary DESC, employee_id) AS rn\n  FROM employees\n)\nSELECT employee_id, department_id, salary FROM ranked WHERE rn <= 3;'),
      'For the top two distinct salary bands, DENSE_RANK <= 2 keeps all three employees in the table above. RANK <= 2 keeps Amy and Bo. Order RANK and DENSE_RANK by salary alone to preserve salary ties.'
    ]),
    lesson('first-latest', 'First, Latest, and Third Event per Entity', true, [23, 39, 123], [
      'Define what counts as an event, what sorts it, and how ties are broken. To keep one latest row per key, sort descending by event timestamp and a stable unique ID.',
      table('Intermediate ranking for one account', 'event_id|event_at|latest_rank|first_rank', [[12,'10:00',3,1],[15,'11:00',2,2],[19,'11:00',1,3]]),
      sql('ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY event_at DESC, event_id DESC)'),
      'Filter ranks in an outer query. Keep rank 1 for the latest row and rank 3 in ascending order for the third event. Use a MAX(date) join when the business rule keeps every event on the latest date. PostgreSQL DISTINCT ON also supports one row per key when its ORDER BY starts with that key.'
    ]),
    lesson('lag', 'LAG, LEAD, and Period-Over-Period Change', true, [62, 50], [
      'LAG and LEAD use the previous and next rows in the window order. If a calendar period is absent, the adjacent row may belong to a different period than the question expects.',
      table('Monthly revenue after LAG', 'month|revenue|previous recorded month|previous revenue', [['January',80,null,null],['March',100,'January',80],['April',110,'March',100]]),
      sql('LAG(month) OVER (PARTITION BY store_id ORDER BY month) AS prev_month,\nLAG(revenue) OVER (PARTITION BY store_id ORDER BY month) AS prev_revenue'),
      'March has no February comparison. Join to a date spine, join on the exact preceding month, or verify the previous month before using LAG. For YoY use the exact calendar year offset. Divide by NULLIF(previous_revenue, 0).'
    ]),
    lesson('frames', 'Window Frames and Running Totals', true, [85, 26, 117], [
      'PARTITION BY selects the group. A frame selects the rows within that group that contribute to a calculation for the current row.',
      table('Same data, different frames', 'day|credits|ROWS 1 PRECEDING|RANGE 1 day PRECEDING', [['Jan 1',10,10,10],['Jan 4',20,30,25],['Jan 4',5,25,25]]),
      sql("SUM(credits) OVER (PARTITION BY account_id\n  ORDER BY credit_day RANGE BETWEEN INTERVAL '1 day' PRECEDING AND CURRENT ROW)"),
      'ROWS counts physical rows in window order. The example assumes a unique ID tie-breaker for the ROWS frame. RANGE uses the ordering value and includes peers at the same value. For row-by-row running totals use ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. For LAST_VALUE over the whole partition, extend the frame to UNBOUNDED FOLLOWING.'
    ])
  ]),
  chapter('sequences', 'Sequences, CTEs, and Recursion', 'Recognize streaks, derive sessions, and build readable multi-step queries.', [
    lesson('streaks', 'Consecutive Days and Gaps and Islands', true, [41, 55], [
      'First reduce events to one row per entity and calendar day. Subtract a consecutive row number from each date. When the dates advance by one day, the difference stays constant.',
      table('One member after deduplicating days', 'visited_day|rn|visited_day − rn', [['2025-06-01',1,'2025-05-31'],['2025-06-02',2,'2025-05-31'],['2025-06-04',3,'2025-06-01'],['2025-06-05',4,'2025-06-01']]),
      sql('visited_day - (ROW_NUMBER() OVER (PARTITION BY member_id ORDER BY visited_day))::int AS island'),
      'Group by member_id and island to get run length and its start and end. For weeks or months, use a consecutive calendar period number. Use LAG and a running sum when island boundaries depend on more than a fixed calendar step.'
    ]),
    lesson('sessions', 'Sessionization and Reset Conditions', true, [116, 63], [
      'Order events by entity and timestamp with a deterministic tie-breaker. Compare each event with its predecessor. Mark the first event and each gap that exceeds the inactivity limit.',
      table('A 30-minute rule applied to one user', 'event_at|previous event|new session|session number', [['09:00',null,1,1],['09:30','09:00',0,1],['10:01','09:30',1,2],['10:01','10:01',0,2]]),
      sql("CASE WHEN prev_at IS NULL OR event_at - prev_at > INTERVAL '30 minutes'\n     THEN 1 ELSE 0 END AS starts_session\n\nSUM(starts_session) OVER (PARTITION BY user_id ORDER BY event_at, event_id\n  ROWS UNBOUNDED PRECEDING) AS session_no"),
      'Compute LAG, the start flag, and the running sum in successive query levels. An exactly 30-minute gap stays in the current session under this definition. Querying only one day can split a session across midnight if the predecessor is outside the slice.'
    ]),
    lesson('cte', 'CTEs and Multi-Step Query Design', true, [27, 108], [
      'A CTE names a query result used within one statement. Split a problem when its grain changes, when a window result needs filtering, or when a step has a distinct business rule.',
      table('Intermediate stages for ranking workshops by sales', 'stage|one row per|example', [['filtered_sales','sale','workshop 9, revenue 25'],['workshop_totals','workshop within track','workshop 9, revenue 80'],['ranked','workshop within track','workshop 9, rank 2'],['final','qualifying workshop','workshop 9, revenue 80']]),
      sql('WITH workshop_totals AS (\n  SELECT track_id, workshop_id, SUM(revenue) AS total\n  FROM sales GROUP BY track_id, workshop_id\n), ranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY track_id ORDER BY total DESC, workshop_id) AS rn\n  FROM workshop_totals\n)\nSELECT track_id, workshop_id, total FROM ranked WHERE rn <= 2;'),
      'A subquery can express the same stages. A temporary table can be queried across multiple statements in its session. If performance matters, inspect the actual plan to see whether PostgreSQL folds or materializes the CTE.'
    ]),
    lesson('recursive', 'Recursive CTEs and Hierarchies', false, [113], [
      'A recursive CTE has an anchor and a recursive term. The anchor seeds the walk, then the recursive term uses the previous iteration to produce the next level.',
      table('Rows produced on each iteration', 'iteration|employee_id|manager_id|depth', [[0,10,null,0],[1,20,10,1],[1,30,10,1],[2,40,20,2]]),
      sql('WITH RECURSIVE tree(employee_id, depth) AS (\n  SELECT employee_id, 0 FROM employees WHERE employee_id = 10\n  UNION ALL\n  SELECT e.employee_id, t.depth + 1\n  FROM employees e JOIN tree t ON e.manager_id = t.employee_id\n)\nSELECT * FROM tree WHERE depth > 0 ORDER BY depth, employee_id;'),
      'Use the actual termination condition. An acyclic tree terminates at leaves. For a general graph, track the path or use cycle detection when the same node can reappear. UNION deduplicates entire result rows, so adding a different depth can defeat naive cycle protection.'
    ])
  ]),
  chapter('performance', 'Query Rewrites, Execution Plans, and Partitioning', 'Practice correctness-preserving rewrites and read the evidence in a plan.', [
    lesson('rewrites', 'Rewriting Filters and Joins', true, [119, 108], [
      'Start by naming the required output rows. Rewrite to use the relevant input grain and keep date predicates directly on the source column when practical.',
      sql("WHERE created_at >= TIMESTAMP '2025-04-01'\n  AND created_at <  TIMESTAMP '2025-05-01'"),
      table('Compare each rewrite against the intended edge cases', 'rewrite|case to test', [['Date extraction → timestamp range','April 30 just before midnight'],['JOIN → EXISTS','A parent with multiple matching children'],['Move filter before LEFT JOIN','Parent with no qualifying child']]),
      'Use EXCEPT ALL in both directions to check result equivalence, disregarding row order. If ordering is part of the contract, check it separately. Use a representative dataset and compare execution plans before claiming a speedup.'
    ]),
    lesson('plans', 'EXPLAIN, Indexes, and Row Estimates', true, [119, 115], [
      'EXPLAIN shows the plan and estimates. EXPLAIN (ANALYZE, BUFFERS) runs the query and adds actual row counts, loops, and buffer usage. Read the tree from its inputs up to the output.',
      table('Illustrative plan excerpt', 'node|estimated rows|actual rows per loop|loops', [['Seq Scan on events',500,120000,1],['Index Scan on devices',1,1,120000],['Nested Loop',500,120000,1]]),
      'Here the scan estimate is off by a factor of 240. The chosen nested loop performs 120,000 lookups. Check predicate selectivity and statistics, then test each change. A sequential scan can be appropriate when most rows qualify. Costs are planner units, and a child node with many loops can do substantial work even when its per-loop time is small.',
      sql("EXPLAIN (ANALYZE, BUFFERS)\nSELECT * FROM events\nWHERE device_id = 12 AND occurred_at >= TIMESTAMP '2025-04-01';"),
      'An index on (device_id, occurred_at) is a candidate for this equality-plus-range filter. Compare the actual plans on realistic data. The practice grader verifies results. Inspect the operation separately to assess speed.'
    ]),
    lesson('partitions', 'Partition Pruning and Statistics', false, [119, 121], [
      'Partition pruning avoids visiting child tables whose constraints exclude the filter range. An index helps PostgreSQL find rows within a table or partition. Statistics help estimate selectivity and choose a plan.',
      table('Filter March 2025 on a table range-partitioned by occurred_at', 'partition|boundary|needed', [['February','[Feb 1, Mar 1)','no'],['March','[Mar 1, Apr 1)','yes'],['April','[Apr 1, May 1)','no']]),
      'Filter directly on the partition key using the same range boundaries. Check which child scans appear or are removed in EXPLAIN. After large changes, inspect estimates and refresh statistics as appropriate. An index can still help when a selected partition contains many irrelevant rows.'
    ])
  ]),
  chapter('analytics', 'Retention, Funnels, Cohorts, and Rolling Metrics', 'Define the population, time windows, and reporting dates before writing SQL.', [
    lesson('retention', 'D1, D7, and D30 Retention', true, [102, 49], [
      'Choose a cohort event, a return event, and a time convention. Day-7 retention counts cohort members active exactly seven calendar days after signup, once per member. Distinguish that from returning at any time in the first seven days.',
      table('Intermediate user-level flags', 'user_id|signup_day|days with activity|returned_d7', [[1,'June 1','0, 7, 7, 9',1],[2,'June 1','0, 6',0],[3,'June 2','7',1]]),
      sql('COUNT(DISTINCT a.user_id) FILTER (WHERE a.active_day = u.signup_day + 7)\n  ::numeric / NULLIF(COUNT(DISTINCT u.user_id), 0)'),
      'Start from eligible signups to retain members with zero activity. For D7, decide whether to exclude signups that have not had seven days to mature. Compute the same eligible denominator when comparing cohorts.'
    ]),
    lesson('funnel', 'Ordered Event Funnels', true, [101, 62], [
      'A funnel needs an entity, ordered stages, and a conversion window. For a view → cart → purchase funnel, each step must occur after the previous qualifying step for the same entity.',
      table('Example after matching the stages', 'user|first view|next cart|next purchase', [[1,'09:00','09:10','09:30'],[2,'09:05','09:20',null],[3,'09:08',null,null]]),
      'User 3 purchased at 09:04. That purchase happened before their view and does not count. The step counts are 3, 2, and 1. Use a stable event ID to order tied timestamps if the business rule allows ties.',
      sql("SELECT user_id, MIN(event_at) FILTER (WHERE kind = 'view') AS viewed_at\nFROM events GROUP BY user_id;"),
      'This query seeds an explicitly first-view funnel. Next find the earliest eligible cart for each seed, then the earliest eligible purchase after that cart within the window. If the rule counts any valid sequence, do not pin each user to their first view without checking what the conversion window implies.'
    ]),
    lesson('cohorts', 'Cohort Tables and Calendar Date Spines', true, [98, 107, 121], [
      'A cohort table groups users by a starting period and tracks them in later age periods. A date spine supplies dates or periods that have no events.',
      table('Rows after building a March calendar and LEFT JOINing transactions', 'day|observed receipts|revenue|3-day calendar sum', [['Mar 1',1,10,10],['Mar 2',0,0,10],['Mar 3',2,7,17],['Mar 4',1,2,9]]),
      sql("SELECT day::date\nFROM generate_series(DATE '2025-03-01', DATE '2025-03-04', INTERVAL '1 day') AS day;"),
      'Pre-aggregate facts to one row per series and day before joining them to the calendar. After filling missing dates, a three-row frame gives a three-day frame. For a cohort table, derive cohort_month and month_age and count distinct users at that grain. Fill empty observed cells with zero and keep not-yet-observable periods separate.'
    ])
  ]),
  chapter('metrics', 'Experiment and Business Metrics', 'Make denominators, attribution windows, and guardrails explicit.', [
    lesson('experiments', 'A/B Assignment and Guardrail Metrics', false, [114], [
      'Start at the assignment unit, usually one user. Attribute events only during the defined analysis window. Use the original assignment for the primary analysis when measuring the effect of assignment.',
      table('Assignment-level outcome rows', 'user|variant|purchases in window|converted|support tickets', [[1,'A',2,1,1],[2,'A',0,0,0],[3,'B',1,1,3],[4,'B',0,0,0]]),
      sql('SELECT variant, COUNT(*) AS assigned, AVG(converted::numeric) AS conversion,\n       AVG(support_tickets::numeric) AS tickets_per_user\nFROM user_outcomes GROUP BY variant;'),
      'Both variants convert 50% here. Support tickets per assigned user are 0.5 and 1.5. A guardrail measures an outcome the experiment should protect. These counts alone do not establish a statistically significant change.'
    ]),
    lesson('business-metrics', 'Metric Definitions and Denominator Checks', true, [118, 86], [
      'Write down the event being counted, entity grain, qualifying population, and window. Then check that each numerator event can contribute at most once to the denominator population.',
      table('One row per order after processing cancellation events', 'market|order_id|cancellation events|cancelled', [['A',11,3,1],['A',12,0,0],['B',21,0,0]]),
      'Market A has one cancelled order out of two, so its rate is 0.50. Market B has a measured rate of zero. A market with no qualifying orders has an undefined rate. If a market must still appear, drive the result from the market table.'
    ])
  ]),
  chapter('engineering', 'Data Engineering SQL Patterns', 'Build deterministic, repeatable transformations and preserve history.', [
    lesson('quality', 'Deduplication and Data Quality Checks', true, [105, 123, 115], [
      'Declare the business key and decide what survives. Use an ingestion timestamp or source sequence plus a deterministic tie-breaker. Check that cleaning does not merge identifiers that the business treats as distinct.',
      table('After normalizing email and ranking each key by latest ingest', 'row_id|normalized_email|ingested_at|rn', [[12,'a@example.com','10:00',2],[19,'a@example.com','10:00',1],[33,'b@example.com','11:00',1]]),
      sql('ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(email))\n                   ORDER BY ingested_at DESC, row_id DESC) AS rn'),
      'Check duplicate keys with GROUP BY and HAVING COUNT(*) > 1. Check missing foreign keys with NOT EXISTS. Compare row counts and business totals at the same grain across source and target. Keep a separate rule for missing keys before ranking.'
    ]),
    lesson('incremental', 'Incremental Loads, Watermarks, and Idempotency', true, [110, 111], [
      'A watermark records what was successfully processed. Use a monotonic source sequence when available. When several rows share an update timestamp, pair it with a unique tie-breaker for resumable pagination.',
      table('Saved checkpoint is (10:00, 42)', 'updated_at|change_id|after checkpoint', [['09:59',99,'no'],['10:00',41,'no'],['10:00',43,'yes'],['10:01',12,'yes']]),
      sql('WHERE (updated_at, change_id) > (:last_updated_at, :last_change_id)\nORDER BY updated_at, change_id'),
      'The colon parameters stand for values supplied by the application. A timestamp-based watermark can miss late-arriving rows. Use a source sequence, or deliberately reread a lookback window and perform a key-based upsert. Advance the checkpoint only after the batch succeeds. A rerun should converge to the same target state.'
    ]),
    lesson('cdc', 'CDC, Upserts, and Deletes', true, [111, 122], [
      'For each business key, order changes by source sequence. For full after-images, a compact batch can keep only the latest event per key. With partial updates, preserve the order and apply or combine fields according to the source contract.',
      table('After compaction', 'key|events in source order|latest operation|intended effect', [[1,'I(20), U(25)','U(25)','write 25'],[2,'I(50), D','D','remove or mark deleted'],[3,'D, I(10)','I(10)','write 10']]),
      'Deduplicate the source before MERGE so a target row is matched by at most one source row. Prevent a late older event from overwriting a newer target, including a recorded deletion. In PostgreSQL, INSERT … ON CONFLICT is useful for constraint-backed upserts. MERGE supports conditional insert, update, and delete actions.',
      'The practice runner grades the SELECT that prepares the batch. Apply those actions in a transaction in a real pipeline.'
    ]),
    lesson('scd', 'SCD Type 2 and Temporal Joins', true, [112, 109], [
      'A Type 2 dimension preserves versions with an effective start and end. Detect attribute changes using NULL-safe comparisons. Close the previous version and insert a new row in the same transaction.',
      table('Customer 7 changes region on July 1', 'customer_id|region|valid_from|valid_to', [[7,'East','2025-01-01','2025-07-01'],[7,'West','2025-07-01',null]]),
      sql('LEFT JOIN customer_dim d\n  ON f.customer_id = d.customer_id\n AND f.transaction_at >= d.valid_from\n AND (f.transaction_at < d.valid_to OR d.valid_to IS NULL)'),
      'A June 30 transaction resolves to East. A July 1 transaction resolves to West. Check that versions do not overlap and that each natural key has at most one current version. Decide how to handle facts that arrive before their dimension and backfilled changes that fall inside an existing interval.'
    ])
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
  'top-n': [7, 19, 27, 38, 40, 56, 68, 78, 93],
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
