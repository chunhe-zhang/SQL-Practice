const table = (title, columns, rows) => ({ title, columns: columns.split('|'), rows });
const sql = query => ({ sql: query.trim() });
const example = (title, question, ...blocks) => ({ title, question, blocks });
const lesson = (id, title, priority, learn, summary, concepts, ...examples) => ({
  id, title, priority, learn, summary, concepts, examples
});
const chapter = (id, title, summary, parts) => ({ id, title, summary, parts });

export const chapters = [
  chapter('fundamentals', 'SQL Foundations', 'Review the query clauses, expressions, and date operations used throughout the course.', [
    lesson('select', 'Query Clauses and Logical Processing Order', "Essential", [7, 120],
      'Read SELECT, WHERE, DISTINCT, ORDER BY, and LIMIT as stages of a query.',
      [
        'FROM and JOIN produce input rows. WHERE filters those rows. GROUP BY and HAVING operate on groups when present. Window functions then see the surviving rows or groups. The SELECT list defines the output columns, DISTINCT removes duplicates across those columns, and ORDER BY and LIMIT determine the final order and size.',
        'AS gives an output expression a name. An output alias is available in ORDER BY, but WHERE filters before the output expression exists. The logical order explains which names and rows are visible. The optimizer may choose a different physical order.',
        'Use a unique tie-breaker when LIMIT must return the same rows for the same data. PostgreSQL puts NULLs first by default for DESC and last for ASC. Use NULLS LAST explicitly when missing scores should trail real scores.'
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
      ),
      example("Filtering with AND, OR, and BETWEEN", "Keep open or queued tickets in teams 2 through 4, inclusive.",
        table("queue", "id|team|state", [[1,1,"open"],[2,2,"open"],[3,4,"queued"],[4,3,"closed"]]),
        sql(`
SELECT id FROM queue
WHERE (state = 'open' OR state = 'queued')
  AND team BETWEEN 2 AND 4
ORDER BY id;`),
        table("Result", "id", [[2],[3]]),
        "AND binds more tightly than OR. Without parentheses, open ticket 1 bypasses the team filter. The grouped condition can also be written as state IN ('open', 'queued')."
      )
    ),
    lesson("distinct", "DISTINCT, Projection, and Duplicate Rows", "Essential", [135,8],
      "Predict how selecting another column changes which rows survive.",
      [
        "SELECT chooses the output columns. DISTINCT compares the entire output row after projection. Two NULLs in the same position count as matching for this comparison.",
        "If you need one particular original row per key, define a rule for choosing it. Ordinary DISTINCT cannot choose the largest amount while silently ignoring the amount column."
      ],
      example("One row per shopping day", "Count each customer and date combination once, even when the orders differ in price.",
        table("orders", "id|cid|day|amount", [[101,1,"2025-04-01",60],[102,1,"2025-04-01",40],[103,1,"2025-04-02",60]]),
        sql(`
SELECT DISTINCT cid, day
FROM orders
ORDER BY cid, day;`),
        table("Result", "cid|day", [[1,"2025-04-01"],[1,"2025-04-02"]]),
        "April 1 appears once. Neither 60 nor 40 was selected. Add amount to SELECT DISTINCT and all three rows survive. For the daily maximum, group by cid and day and select MAX(amount)."
      )
    ),
    lesson("nulls", "NULL, Three-Valued Logic, and IS DISTINCT FROM", "Essential", [4,48,112],
      "Decide whether an unknown value should qualify for a filter or count as a change.",
      [
        "A comparison can be TRUE, FALSE or UNKNOWN. WHERE keeps a row only when the condition evaluates to TRUE. NOT turns FALSE into TRUE, but NOT UNKNOWN is still UNKNOWN.",
        "Use IS NULL to test absence. IS DISTINCT FROM compares two values without an unknown result. Two missing values count as unchanged and a move between missing and known counts as a change."
      ],
      example("Which discounts differ from zero?", "Compare ordinary inequality with a rule that also includes missing discounts.",
        table("offers", "id|discount", [[1,10],[2,0],[3,null]]),
        sql(`
SELECT id, discount, discount = 0 AS zero,
       NOT (discount = 0) AS nonzero,
       discount IS DISTINCT FROM 0 AS different
FROM offers ORDER BY id;`),
        table("Result", "id|discount|zero|nonzero|different", [[1,10,false,true,true],[2,0,true,false,false],[3,null,null,null,true]]),
        "WHERE discount <> 0 keeps only row 1. Row 3 might have a zero discount, so the comparison cannot establish a match. WHERE discount IS DISTINCT FROM 0 keeps rows 1 and 3."
      )
    ),
    lesson("expressions", "CASE, COALESCE, NULLIF, and Numeric Casts", "Essential", [14,83],
      "Separate missing inputs, zero denominators and measured rates of zero.",
      [
        "CASE takes the first true WHEN. Put narrower rules first. Without ELSE an unmatched row returns NULL. COALESCE(a, b) returns the first non-NULL argument, so COALESCE(0, 5) keeps 0.",
        "NULLIF(a, b) returns NULL when a equals b and otherwise returns a. NULLIF(visits, 0) makes division safe. Cast before division because PostgreSQL truncates an integer quotient before a later cast can recover the fraction."
      ],
      example("Conversion rates for quiet stores", "Label missing traffic separately from a day with no visitors and keep a measured zero.",
        table("traffic", "store|sales|visits", [[1,1,4],[2,0,4],[3,0,0],[4,0,null]]),
        sql(`
SELECT store,
       CASE WHEN visits IS NULL THEN 'missing'
            WHEN visits = 0 THEN 'no visits'
            ELSE 'measured' END AS status,
       ROUND(sales::numeric / NULLIF(visits, 0), 2) AS rate,
       COALESCE(visits, 0) AS display_visits
FROM traffic ORDER BY store;`),
        table("Result", "store|status|rate|display_visits", [[1,"measured",0.25,4],[2,"measured",0,4],[3,"no visits",null,0],[4,"missing",null,0]]),
        "For store 1 the denominator stays 4. For store 3 it becomes NULL. The display column hides the difference between stores 3 and 4, so calculate the rate from the original visits."
      )
    ),
    lesson("strings", "TRIM, LOWER, LIKE, and SPLIT_PART", "Standard", [13,105,106],
      "Clean a text key and distinguish matching a pattern from matching a field.",
      [
        "TRIM removes surrounding spaces by default. LOWER normalizes case. NULLIF(TRIM(raw), '') converts a blank key to NULL. Apply only the changes allowed by the key definition.",
        "LIKE uses % for any sequence and _ for one character. ILIKE ignores case in PostgreSQL. SPLIT_PART selects a field by position starting at 1. Use an anchored regular expression with ~ when the entire format matters."
      ],
      example("Route tagged alerts", "Keep two-field tags whose second field is exactly urgent after cleanup. The first field must contain a non-space character.",
        table("alerts", "id|tag", [[1," NY : Urgent "],[2,"LA:nonurgent"],[3,"CA:urgent:old"],[4," :urgent"]]),
        sql(`
SELECT id, UPPER(TRIM(SPLIT_PART(tag, ':', 1))) AS site
FROM alerts
WHERE tag ~ '^[^:]+:[^:]+$'
  AND TRIM(SPLIT_PART(tag, ':', 1)) <> ''
  AND LOWER(TRIM(SPLIT_PART(tag, ':', 2))) = 'urgent'
ORDER BY id;`),
        table("Result", "id|site", [[1,"NY"]]),
        "ILIKE '%urgent%' would admit “nonurgent”. The anchors enforce two fields, and the first-field check catches a site made entirely of spaces."
      )
    ),
    lesson('dates', 'DATE, TIMESTAMP, INTERVAL, and DATE_TRUNC', "Essential", [10, 119],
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
    ),
    lesson("timezone", "AT TIME ZONE and Local Date Boundaries", "Standard", [128],
      "Turn an instant into the right business date, including daylight-saving changes.",
      [
        "For a timestamptz input, AT TIME ZONE returns the local clock reading in the named zone. For a timestamp without a zone, the same operator interprets that clock reading in the zone and returns an instant.",
        "For a local day, convert both local midnights separately. The elapsed time between them can be 23 or 25 hours. A fixed UTC offset cannot describe both sides of a clock change."
      ],
      example("Toronto reporting day", "Select events on March 9 in Toronto. The input times are UTC instants.",
        table("events", "id|ts", [[1,"2025-03-09 04:59+00"],[2,"2025-03-09 05:00+00"],[3,"2025-03-10 03:59+00"],[4,"2025-03-10 04:00+00"]]),
        sql(`
SELECT id, (ts AT TIME ZONE 'America/Toronto')::date AS local_day
FROM events
WHERE ts >= TIMESTAMP '2025-03-09' AT TIME ZONE 'America/Toronto'
  AND ts <  TIMESTAMP '2025-03-10' AT TIME ZONE 'America/Toronto'
ORDER BY id;`),
        table("Result", "id|local_day", [[2,"2025-03-09"],[3,"2025-03-09"]]),
        "The UTC bounds are 05:00 on March 9 and 04:00 on March 10. Adding 24 hours to the lower bound would incorrectly keep event 4."
      )
    )
  ]),
  chapter('joins', 'Joins and Join Types', 'Control matching, missing rows, and the grain of a joined result.', [
    lesson('join-types', 'INNER, LEFT, RIGHT, FULL, SELF, and CROSS JOIN', "Essential", [11, 53],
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
    lesson('join-filter', 'Join Predicates in ON and Row Filters in WHERE', "Essential", [3, 75],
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
    lesson('join-fanout', 'Join Cardinality and Pre-Aggregation', "Essential", [108, 115],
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
    lesson('intervals', 'Non-Equi Joins and Half-Open Intervals', "Standard", [90, 124],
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
    ),
    lesson("self-join", "Self Joins and Unique Pairs", "Standard", [11,34,77],
      "Use aliases for two roles and decide whether the order of a pair matters.",
      [
        "A self join reads the same relation under two aliases. For a reporting line, match employee.manager_id to manager.id. Roles matter, so reversing the pair changes its meaning.",
        "For interchangeable items, a.id < b.id removes self-pairs and reverse copies. Enforce one occurrence per item in each group before pairing."
      ],
      example("Items often bought together", "Count baskets containing each unordered pair. A repeated scan should count only once.",
        table("scans", "basket|item", [[1,"A"],[1,"A"],[1,"B"],[1,"C"],[2,"B"],[2,"A"]]),
        sql(`
WITH items AS (SELECT DISTINCT basket, item FROM scans)
SELECT a.item AS first_item, b.item AS second_item, COUNT(*) AS baskets
FROM items a JOIN items b
  ON a.basket = b.basket AND a.item < b.item
GROUP BY a.item, b.item
ORDER BY a.item, b.item;`),
        table("Result", "first_item|second_item|baskets", [["A","B",2],["A","C",1],["B","C",1]]),
        "Basket 1 contributes AB, AC and BC. Basket 2 adds AB. Using <> would also produce BA, CA and CB."
      )
    ),
    lesson("cross-join", "CROSS JOIN and Missing Combinations", "Standard", [58,121],
      "Build the rows a report expects before looking for absent facts.",
      [
        "CROSS JOIN creates every pairing. With two stores and three days, the expected grid has six rows. Restrict the date range and remove duplicate keys before multiplying them.",
        "Start from the grid because grouping the reports alone cannot produce an absent pair. A NOT EXISTS check keeps a missing pair even when other pairs have duplicate reports."
      ],
      example("Find a reporting gap", "Return each site and shift with no check-in.",
        table("sites", "site", [[1],[2]]),
        table("shifts", "shift", [["am"],["pm"]]),
        table("checkins", "site|shift", [[1,"am"],[1,"am"],[2,"pm"]]),
        sql(`
SELECT s.site, t.shift
FROM sites s CROSS JOIN shifts t
WHERE NOT EXISTS (
  SELECT 1 FROM checkins c
  WHERE c.site = s.site AND c.shift = t.shift
)
ORDER BY s.site, t.shift;`),
        table("Expected grid before filtering", "site|shift|has check-in", [[1,"am",true],[1,"pm",false],[2,"am",false],[2,"pm",true]]),
        table("Result", "site|shift", [[1,"pm"],[2,"am"]]),
        "Four expected combinations minus two distinct observed pairs leaves two gaps. Subtracting three check-in rows would give the wrong count."
      )
    ),
    lesson("full-join", "FULL OUTER JOIN and Reconciliation", "Essential", [53,115],
      "Separate missing keys from changed measures on either side of a load.",
      [
        "A FULL JOIN keeps matches and unmatched rows from both inputs. Reduce both sides to the same unique, non-NULL key first. Otherwise each match might expand into several rows.",
        "COALESCE returns the available key. Test the original keys to detect absence, then compare nullable measures with IS DISTINCT FROM."
      ],
      example("Compare two daily extracts", "Report only missing, unexpected or changed SKUs. NULL units mean unknown.",
        table("expected", "sku|units", [["A",0],["B",null],["C",8]]),
        table("loaded", "sku|units", [["B",0],["C",8],["D",3]]),
        sql(`
SELECT COALESCE(e.sku, l.sku) AS sku,
       CASE WHEN e.sku IS NULL THEN 'extra'
            WHEN l.sku IS NULL THEN 'missing'
            ELSE 'changed' END AS issue
FROM expected e FULL JOIN loaded l ON e.sku = l.sku
WHERE e.sku IS NULL OR l.sku IS NULL
   OR e.units IS DISTINCT FROM l.units
ORDER BY sku;`),
        table("Result", "sku|issue", [["A","missing"],["B","changed"],["D","extra"]]),
        "A is missing even though its expected quantity was zero. B is present with a change from unknown to zero. Replacing every missing value with zero before comparing would hide both problems."
      )
    )
  ]),
  chapter('aggregation', 'Aggregations, GROUP BY, and HAVING', 'Define reporting grain and compute counts, ratios, and distributions.', [
    lesson('groups', 'GROUP BY, Aggregate Functions, and HAVING', "Essential", [22, 66],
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
        'Customer 2 disappears at WHERE because its only order is pending. Customer 3 reaches GROUP BY and disappears at HAVING with one paid order. Customer 1 survives both tests.'
      )
    ),
    lesson("count", "COUNT(*), COUNT(column), and COUNT(DISTINCT)", "Essential", [8,99],
      "Choose whether to count rows, recorded values or unique entities.",
      [
        "COUNT(*) counts input rows. COUNT(x) skips NULLs but keeps repeats. COUNT(DISTINCT x) also removes repeated known values. GROUP BY x places all NULL keys in one group.",
        "After a LEFT JOIN an unmatched left row still contributes one output row. Count a non-nullable right key to count actual matches. With no input and no GROUP BY, COUNT returns 0 while SUM and AVG return NULL."
      ],
      example("Attendance versus attendance records", "Include empty classes and distinguish check-ins from known attendees.",
        table("classes", "class_id", [[1],[2]]),
        table("visits", "id|class_id|student", [[10,1,7],[11,1,7],[12,1,null]]),
        sql(`
SELECT c.class_id, COUNT(*) AS joined_rows, COUNT(v.id) AS visits,
       COUNT(v.student) AS identified, COUNT(DISTINCT v.student) AS people
FROM classes c LEFT JOIN visits v USING (class_id)
GROUP BY c.class_id ORDER BY c.class_id;`),
        table("After LEFT JOIN", "class_id|visit id|student", [[1,10,7],[1,11,7],[1,12,null],[2,null,null]]),
        table("Result", "class_id|joined_rows|visits|identified|people", [[1,3,3,2,1],[2,1,0,0,0]]),
        "Student 7 checked in twice. The anonymous visit counts toward visits alone among the three right-side measures. Class 2 has one placeholder row with every right-side field NULL."
      )
    ),
    lesson('ratios', 'FILTER, CASE, and Conditional Aggregation', "Essential", [5, 12, 14],
      'Compute several metrics from one group and combine rates at the correct grain.',
      [
        'FILTER gives each aggregate its own input condition. COUNT(*) FILTER (WHERE paid) returns zero when no rows qualify. COUNT(CASE WHEN paid THEN 1 ELSE 0 END) counts every row because zero is a known value. SUM(CASE WHEN condition THEN amount ELSE 0 END) expresses a similar conditional sum. A pivot can use one aggregate per target column, such as MAX(address) FILTER (WHERE role = \'billing\'). Confirm at most one billing address per group if that value must be unique.',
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
    lesson("two-stage", "Two-Stage Aggregation and Histograms", "Essential", [1,16],
      "Change the unit of analysis from events to entities and then to frequency buckets.",
      [
        "Write down what one row represents after each GROUP BY. To count people with exactly k events, first produce one row per person with an event count. Then group those rows by their count.",
        "COUNT(COUNT(*)) at one grouping level has no second set of groups to count. A derived table or CTE gives the second aggregate its own input."
      ],
      example("Distribution of support workload", "How many active agents closed one, two or more cases? Show each observed count.",
        table("closed_cases", "agent|case_id", [["A",1],["A",2],["B",3],["C",4],["C",5]]),
        sql(`
WITH workload AS (
  SELECT agent, COUNT(*) AS cases FROM closed_cases GROUP BY agent
)
SELECT cases, COUNT(*) AS agents
FROM workload GROUP BY cases ORDER BY cases;`),
        table("workload", "agent|cases", [["A",2],["B",1],["C",2]]),
        table("Result", "cases|agents", [[1,1],[2,2]]),
        "The first stage yields A → 2, B → 1 and C → 2. The second counts A and C together. To include inactive agents, start with the roster and count matched case IDs."
      )
    ),
    lesson("pivot", "Conditional Pivot with MAX and FILTER", "Standard", [80,25],
      "Turn category rows into fixed columns and handle duplicate categories deliberately.",
      [
        "Group by the output key. Give each output column its own aggregate and category condition. FILTER keeps the condition local to one measure. A global WHERE would remove rows needed for the other columns.",
        "MAX selects one value per cell. When multiple records qualify it chooses the greatest value, which might be unrelated to recency. Resolve competing versions before pivoting."
      ],
      example("Reshape contact channels", "Return one row per account with separate email and phone columns. Each channel occurs at most once per account.",
        table("contacts", "acct|kind|value", [[1,"phone","555"],[1,"email","a@example.org"],[2,"phone","999"]]),
        sql(`
SELECT acct,
       MAX(value) FILTER (WHERE kind = 'email') AS email,
       MAX(CASE WHEN kind = 'phone' THEN value END) AS phone
FROM contacts GROUP BY acct ORDER BY acct;`),
        table("Result", "acct|email|phone", [[1,"a@example.org","555"],[2,null,"999"]]),
        "The two columns demonstrate equivalent filtering styles. No email qualifies for account 2, so MAX receives no known value. For amounts that should accumulate, use SUM instead."
      )
    ),
    lesson("weighted", "Weighted Averages and Ratio of Sums", "Essential", [18,86],
      "Recover an overall rate from group rates with different denominators.",
      [
        "AVG(rate) gives each group one vote. For a per-item rate, weight each group by its item count. Multiply each rate by its weight, sum those products and divide by the sum of eligible weights.",
        "Remove a missing rate from both sums. Otherwise its weight remains in the denominator and silently acts like a measured zero. Keep full precision until the final division."
      ],
      example("Fleet-wide failure percentage", "Combine depot failure percentages, ignoring depots with unknown rates or nonpositive volumes.",
        table("depots", "depot|volume|pct", [["A",10,50],["B",90,10],["C",100,null]]),
        sql(`
SELECT AVG(pct) AS mean_depot_pct,
       SUM(volume * pct) / NULLIF(SUM(volume), 0) AS item_pct
FROM depots
WHERE pct IS NOT NULL AND volume > 0;`),
        table("Eligible volumes", "depot|items|failures", [["A",10,5],["B",90,9]]),
        table("Result", "mean_depot_pct|item_pct", [[30,14]]),
        "A contributes 5 failures and B contributes 9. The average depot has a 30% rate, while 14 of 100 measured items failed. If raw failed counts exist, divide their total by the measured volume directly."
      )
    ),
    lesson('distributions', 'PERCENTILE_CONT and Cumulative Frequencies', "Standard", [32, 57],
      'Find medians in raw observations and in tables compressed to value-count pairs.',
      [
        'PERCENTILE_CONT(0.5) interpolates between the two central observations for an even row count. PERCENTILE_DISC selects a value from the input distribution. Both are ordered-set aggregates that take the sort order inside WITHIN GROUP.',
        'One frequency row can represent many observations. Computing a percentile across the distinct values alone gives every frequency bucket equal weight. Cumulative frequencies give the range of positions represented by each value.'
      ],
      example("Median of raw values", "Compare the interpolated midpoint to an observed value.",
        table("waits", "minutes", [[2],[4],[8],[20]]),
        sql(`
SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY minutes) AS continuous,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY minutes) AS discrete
FROM waits;`),
        table("Result", "continuous|discrete", [[6,4]]),
        "The middle pair is 4 and 8. Interpolation returns 6. The discrete percentile reaches half of the observations at 4."
      ),
      example('Find the median wait from counts', 'A wait of 2 days occurred twice, 5 days occurred three times, and 12 days occurred once.',
        sql(`
WITH ends AS (
    SELECT wait, frequency,
           SUM(frequency) OVER (ORDER BY wait ROWS UNBOUNDED PRECEDING) AS last_pos
    FROM wait_histogram
)
SELECT wait, frequency, last_pos - frequency + 1 AS first_pos, last_pos
FROM ends ORDER BY wait;`),
        table('Position ranges after cumulative sum', 'wait|frequency|first_pos|last_pos', [[2,2,1,2],[5,3,3,5],[12,1,6,6]]),
        'The central positions are 3 and 4. Both lie within the range for 5, so the median is 5. With positive integer frequencies and total n, the two positions are (n + 1) / 2 and (n + 2) / 2 using integer division. Average the values found at those two positions.'
      )
    ),
    lesson("subtotals", "GROUPING SETS, ROLLUP, and CUBE", "Optional", [133],
      "Build detail rows and subtotals together without confusing a missing label with a total.",
      [
        "GROUPING SETS lists each output grain. The empty set () means one grand total. ROLLUP(region, channel) expands to (region, channel), (region) and (). CUBE also adds (channel).",
        "An omitted grouping column appears as NULL on a subtotal. GROUPING(column) returns 1 for that omission and 0 when the column participates, even when its actual value is NULL."
      ],
      example("Channel totals with unknown sources", "Return channel totals and a grand total, keeping unknown sources separate.",
        table("sales", "channel|amount", [["web",7],["web",3],[null,2]]),
        sql(`
SELECT channel, GROUPING(channel) AS is_total, SUM(amount) AS revenue
FROM sales
GROUP BY GROUPING SETS ((channel), ())
ORDER BY is_total, channel NULLS LAST;`),
        table("Result", "channel|is_total|revenue", [["web",0,10],[null,0,2],[null,1,12]]),
        "The unknown channel earned 2 and all channels earned 12. COALESCE(channel, 'All') would give both rows the same label. Test GROUPING first."
      )
    )
  ]),
  chapter('subqueries', 'Subqueries, NULL, and Set Operations', 'Compare rows with groups, test membership, and preserve missing values where they matter.', [
    lesson('scalar', 'Scalar and Correlated Subqueries', "Essential", [67, 87],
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
    lesson("group-max", "MAX per Group and Aggregate Joins", "Essential", [43,46],
      "Return the rows behind a maximum and decide what to do with ties.",
      [
        "MAX(day) returns a date. It says nothing about the other columns in the row. Selecting MAX(day) and MAX(amount) independently can combine values from different rows.",
        "Calculate one maximum per key, then join on both the key and the maximum. This keeps all ties. For one winner, use ROW_NUMBER with a stable tie-breaker."
      ],
      example("Everything on the last dispatch day", "Return every parcel shipped on the most recent known date for its depot.",
        table("parcels", "depot|id|day", [[1,1,"2025-04-01"],[1,2,"2025-04-02"],[1,3,"2025-04-02"],[2,4,"2025-04-01"],[3,5,null]]),
        sql(`
WITH latest AS (
  SELECT depot, MAX(day) AS last_day FROM parcels GROUP BY depot
)
SELECT p.depot, p.id, p.day
FROM parcels p JOIN latest l ON p.depot = l.depot AND p.day = l.last_day
ORDER BY p.depot, p.id;`),
        table("latest", "depot|last_day", [[1,"2025-04-02"],[2,"2025-04-01"],[3,null]]),
        table("Result", "depot|id|day", [[1,2,"2025-04-02"],[1,3,"2025-04-02"],[2,4,"2025-04-01"]]),
        "Joining only on date would match parcel 1 to depot 2. Depot 3 has no known date, so its maximum is NULL and the equality cannot match."
      )
    ),
    lesson('exists', 'EXISTS, NOT EXISTS, and Three-Valued Logic', "Essential", [29, 104],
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
    lesson("membership", "IN, NOT IN, ANY, and ALL", "Standard", [3,70,97],
      "Predict membership tests with NULLs and empty inputs.",
      [
        "IN is equivalent to = ANY. A single match is enough for TRUE. NOT IN is equivalent to <> ALL. Every comparison must be true, so a NULL on the right can prevent a nonmatching row from passing.",
        "For an empty subquery ANY is false and ALL is true. For “no matching key”, a correlated NOT EXISTS tests for an actual match. Decide separately whether to keep missing keys on the left."
      ],
      example("Blocked accounts", "Which account IDs survive when the block list includes a missing ID?",
        table("accounts", "id", [[1],[2],[3]]),
        table("blocked", "id", [[2],[null]]),
        sql(`
SELECT a.id, a.id IN (SELECT id FROM blocked) AS listed,
       a.id NOT IN (SELECT id FROM blocked) AS via_not_in,
       NOT EXISTS (SELECT 1 FROM blocked b WHERE b.id = a.id) AS via_anti
FROM accounts a ORDER BY a.id;`),
        table("Result", "id|listed|via_not_in|via_anti", [[1,null,null,true],[2,true,false,false],[3,null,null,true]]),
        "For account 1, “1 <> 2 AND 1 <> NULL” is UNKNOWN. A WHERE clause using NOT IN would return no rows. The anti-join keeps 1 and 3."
      )
    ),
    lesson("division", "Relational Division with Double NOT EXISTS", "Standard", [2,35,104],
      "Translate “has every required item” into a test for a missing match.",
      [
        "For each candidate, ask which required items they lack. The inner NOT EXISTS identifies a missing item. The outer NOT EXISTS accepts the candidate when that list is empty.",
        "Duplicate completions cannot compensate for a missing requirement. Extra completions do no harm. For an empty requirement list every candidate passes unless you explicitly require at least one item."
      ],
      example("Release approval", "Which builds passed every mandatory check?",
        table("builds", "id", [[1],[2],[3]]),
        table("required", "code", [["A"],["B"]]),
        table("passes", "build|code", [[1,"A"],[1,"A"],[2,"B"],[2,"A"],[2,"C"]]),
        sql(`
SELECT b.id
FROM builds b
WHERE NOT EXISTS (
  SELECT 1 FROM required r
  WHERE NOT EXISTS (
    SELECT 1 FROM passes p WHERE p.build = b.id AND p.code = r.code
  )
)
ORDER BY b.id;`),
        table("Missing requirements", "build|missing", [[1,"B"],[2,"none"],[3,"A, B"]]),
        table("Result", "id", [[2]]),
        "Build 1 lacks B, build 2 lacks nothing and build 3 lacks A and B. Counting raw passes would give build 1 a misleading total of two."
      )
    ),
    lesson('sets', 'UNION, INTERSECT, and EXCEPT', "Essential", [103, 122],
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
      ),
      example("Set membership versus multiplicity", "For the key A, compare the number of copies emitted by each operation.",
        table("a", "k", [["A"],["A"],["A"]]),
        table("b", "k", [["A"],["A"]]),
        sql(`
SELECT (SELECT COUNT(*) FROM (TABLE a UNION TABLE b) u) AS combined,
       (SELECT COUNT(*) FROM (TABLE a UNION ALL TABLE b) u) AS appended,
       (SELECT COUNT(*) FROM (TABLE a INTERSECT ALL TABLE b) i) AS shared,
       (SELECT COUNT(*) FROM (TABLE a EXCEPT ALL TABLE b) e) AS surplus;`),
        table("Result", "combined|appended|shared|surplus", [[1,5,2,1]]),
        "TABLE a is PostgreSQL shorthand for SELECT * FROM a. UNION collapses all five copies. INTERSECT ALL pairs two copies, leaving one unmatched occurrence on the left."
      )
    )
  ]),
  chapter('windows', 'Window Functions', 'Rank tied rows, compare events, and calculate running totals, moving averages and shares.', [
    lesson('top-n', 'ROW_NUMBER, RANK, and DENSE_RANK', "Essential", [33, 78, 28],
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
    lesson('first-latest', 'Window Partitioning, Tie-Breakers, and DISTINCT ON', "Essential", [23, 39, 123],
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
    lesson('lag', 'LAG and LEAD', "Essential", [62, 50],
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
      ),
      example("The next recorded state", "For each observation show what follows it, even if the next value is missing.",
        table("changes", "id|status", [[1,"new"],[2,null],[3,"closed"]]),
        sql(`
SELECT id, status, LEAD(status, 1, 'end') OVER (ORDER BY id) AS next_state
FROM changes ORDER BY id;`),
        table("Result", "id|status|next_state", [[1,"new",null],[2,null,"closed"],[3,"closed","end"]]),
        "The default argument applies only when there is no next row. Row 1 has a next row whose status is NULL. Filtering out missing statuses before computing LEAD would change its neighbor."
      )
    ),
    lesson('frames', 'Window Frames with ROWS, RANGE, and GROUPS', "Essential", [117, 107],
      'Choose whether a frame counts rows, ordering values, or peer groups.',
      [
        'PARTITION BY selects a group of rows. The frame selects which of those rows an aggregate can see for the current row. ROWS counts physical positions in window order. RANGE uses ordering values and includes equal-valued peers. GROUPS counts consecutive peer groups.',
        'Peers are rows tied on every window sort key. With ORDER BY, the default frame runs from the beginning through the last peer of the current row. Referencing CURRENT ROW in a ROWS frame stops at the physical row. In RANGE or GROUPS it includes its peers.'
      ],
      example('Compare a previous row with a previous calendar day', 'Compare three frames including the previous event, the previous calendar day or the previous observed date group.',
        sql(`
SELECT entry_id, credit_day, credits,
       SUM(credits) OVER (
           PARTITION BY account_id ORDER BY credit_day, entry_id
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS by_row,
       SUM(credits) OVER (
           PARTITION BY account_id ORDER BY credit_day
           RANGE BETWEEN INTERVAL '1 day' PRECEDING AND CURRENT ROW
       ) AS by_day,
       SUM(credits) OVER (
           PARTITION BY account_id ORDER BY credit_day
           GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS by_group
FROM credits_ledger
ORDER BY account_id, credit_day, entry_id;`),
        table('Frame results for one account', 'entry_id|day|credits|by_row|by_day|by_group', [[1,'Jan 1',10,10,10,10],[2,'Jan 4',20,30,25,35],[3,'Jan 4',5,25,25,35]]),
        'For entry 2, the ROWS frame reaches Jan 1. The RANGE frame excludes Jan 1 and includes both Jan 4 entries. GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW with ORDER BY credit_day includes both date groups for Jan 4, giving 35.'
      )
    ),
    lesson("running-total", "Running Total with SUM OVER", "Essential", [85,91],
      "Accumulate transactions in order and reset the balance at the right boundary.",
      [
        "GROUP BY collapses each group to one row. SUM(amount) OVER (...) keeps every row and gives each one a subtotal. PARTITION BY sets where to restart. ORDER BY sets the sequence inside that partition.",
        "ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW starts at the first row and stops at this entry. Give same-day entries a stable order. For a single closing balance per day, sum by day first."
      ],
      example("Month-to-date cash flow", "Show each entry and the net amount posted to that account so far this month.",
        table("ledger", "acct|day|id|amount", [[7,"2025-01-30",1,40],[7,"2025-01-31",2,20],[7,"2025-01-31",3,-5],[7,"2025-02-01",4,9],[8,"2025-02-01",5,12]]),
        sql(`
SELECT acct, day, id, amount,
       SUM(amount) OVER (
         PARTITION BY acct, DATE_TRUNC('month', day)
         ORDER BY day, id
         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS mtd
FROM ledger
ORDER BY acct, day, id;`),
        table("Frames for account 7", "id|entries in frame|calculation", [[1,"1","40"],[2,"1, 2","40 + 20"],[3,"1, 2, 3","40 + 20 − 5"],[4,"4","9"]]),
        table("Result", "acct|day|id|amount|mtd", [[7,"2025-01-30",1,40,40],[7,"2025-01-31",2,20,60],[7,"2025-01-31",3,-5,55],[7,"2025-02-01",4,9,9],[8,"2025-02-01",5,12,12]]),
        "On January 31 the two balances are 60 and 55. ORDER BY day with the default frame would give both rows 55. To show January 31 alone, calculate the balance first and filter in an outer query. Filtering earlier would lose the opening 40."
      )
    ),
    lesson("moving-average", "Moving Average with AVG OVER", "Essential", [26,134],
      "Compare the last three observations with the last three calendar days.",
      [
        "AVG divides the sum by the number of non-NULL inputs. For three observations, use ROWS with two preceding rows and the current row. For three calendar dates, order by a DATE and use RANGE with an interval of two days.",
        "Decide the unit before averaging. Multiple readings on the same day give that day extra weight. Aggregate to one row per sensor and day first if each observed day should count once."
      ],
      example("Three readings or three days?", "For one sensor with one reading per observed day, calculate both averages. Use available data at the beginning.",
        table("readings", "day|value", [["2025-04-01",10],["2025-04-02",20],["2025-04-05",30],["2025-04-06",40]]),
        sql(`
SELECT day, value,
       ROUND(AVG(value) OVER obs, 2) AS last_3_rows,
       COUNT(value) OVER cal AS observed_days,
       ROUND(AVG(value) OVER cal, 2) AS last_3_days
FROM readings
WINDOW obs AS (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW),
       cal AS (ORDER BY day RANGE BETWEEN INTERVAL '2 days' PRECEDING
                                  AND CURRENT ROW)
ORDER BY day;`),
        table("Which values enter AVG?", "day|last 3 rows|last 3 dates", [["Apr 1","10","10"],["Apr 2","10, 20","10, 20"],["Apr 5","10, 20, 30","30"],["Apr 6","20, 30, 40","30, 40"]]),
        table("Result", "day|value|last_3_rows|observed_days|last_3_days", [["2025-04-01",10,10,1,10],["2025-04-02",20,15,2,15],["2025-04-05",30,20,1,30],["2025-04-06",40,30,2,35]]),
        "On April 5 the last three readings average (10 + 20 + 30) / 3 = 20. April 3–5 contains only 30. To require three measured days, use CASE WHEN COUNT(value) OVER cal = 3 THEN AVG(value) OVER cal END. If absent days mean zero sales, build a daily calendar and fill zeros first. That policy would give 10."
      )
    ),
    lesson("value-functions", "FIRST_VALUE, LAST_VALUE, and NTH_VALUE", "Standard", [23,39,125],
      "Read a position within a frame while retaining each event.",
      [
        "ROW_NUMBER labels a row. A value function copies a value from another position onto this row. NTH_VALUE starts at position 1 and returns NULL if the position is outside the frame.",
        "With ORDER BY, the default frame ends at the current peer group. LAST_VALUE can therefore equal the current value. End at UNBOUNDED FOLLOWING to see the last event of the entire partition."
      ],
      example("Opening and closing states", "Attach the first, second and final state to every ticket update. Sequence numbers are unique within a ticket.",
        table("updates", "ticket|seq|state", [[1,1,"new"],[1,2,"open"],[1,3,"closed"],[2,1,"new"]]),
        sql(`
SELECT ticket, seq,
       LAST_VALUE(state) OVER (PARTITION BY ticket ORDER BY seq) AS so_far,
       FIRST_VALUE(state) OVER w AS first_state,
       NTH_VALUE(state, 2) OVER w AS second_state,
       LAST_VALUE(state) OVER w AS final_state
FROM updates
WINDOW w AS (PARTITION BY ticket ORDER BY seq
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
ORDER BY ticket, seq;`),
        table("Result", "ticket|seq|so_far|first_state|second_state|final_state", [[1,1,"new","new","open","closed"],[1,2,"open","new","open","closed"],[1,3,"closed","new","open","closed"],[2,1,"new","new",null,"new"]]),
        "The first update already shows “closed” in final_state. Ticket 2 has no second update. Use the full frame for a retrospective report and the frame ending at the current row for information available at that time."
      )
    ),
    lesson("window-share", "Partition Totals and Share of Total", "Standard", [126],
      "Calculate a percentage of a group without joining a separate totals table.",
      [
        "An aggregate window without ORDER BY reads the whole partition by default. OVER () spans all rows. Adding an order can turn a fixed denominator into a running one.",
        "Window functions see the rows left after grouping and HAVING. In SUM(SUM(qty)) OVER (...), the inner SUM produces one row per group and the outer SUM combines those group totals."
      ],
      example("Share of units by product", "Show each product’s share of all units in its store. Keep stores with zero recorded units.",
        table("sales", "store|sku|qty", [[1,"A",2],[1,"A",1],[1,"B",7],[2,"C",0]]),
        sql(`
SELECT store, sku, SUM(qty) AS units,
       SUM(SUM(qty)) OVER w AS store_units,
       ROUND(100.0 * SUM(qty) / NULLIF(SUM(SUM(qty)) OVER w, 0), 1) AS pct
FROM sales
GROUP BY store, sku
WINDOW w AS (PARTITION BY store)
ORDER BY store, sku;`),
        table("Result", "store|sku|units|store_units|pct", [[1,"A",3,10,30],[1,"B",7,10,70],[2,"C",0,0,null]]),
        "The two A rows become 3 units before the window sees them. To show A alone with a 30% share, filter the finished result. A WHERE filter on A inside this query would give 100%."
      )
    ),
    lesson("quantiles", "NTILE, PERCENT_RANK, and CUME_DIST", "Optional", [127],
      "Choose between balanced row buckets and percentile positions that respect ties.",
      [
        "NTILE(k) assigns nearly equal numbers of rows to k buckets. Earlier buckets get any extra rows. A tie can cross a boundary, so add a unique key to make membership reproducible.",
        "PERCENT_RANK is (rank − 1) / (row count − 1), or zero for a single row. CUME_DIST counts through the last peer and divides by the row count. In ascending order it measures the fraction at or below this value."
      ],
      example("Split a queue into two batches", "Balance worker loads and show how ties affect percentile positions.",
        table("jobs", "id|cost", [[1,10],[2,20],[3,20],[4,40]]),
        sql(`
SELECT id, cost, NTILE(2) OVER (ORDER BY cost, id) AS batch,
       ROUND((PERCENT_RANK() OVER w)::numeric, 2) AS pct_rank,
       CUME_DIST() OVER w AS cumulative
FROM jobs
WINDOW w AS (ORDER BY cost)
ORDER BY cost, id;`),
        table("Result", "id|cost|batch|pct_rank|cumulative", [[1,10,1,0,0.25],[2,20,1,0.33,0.75],[3,20,2,0.33,0.75],[4,40,2,1,1]]),
        "The two jobs costing 20 split across batches. Both rank second, and three of four jobs cost at most 20. Adding id to w would break the tie and change both percentile calculations."
      )
    )
  ]),
  chapter('sequences', 'Sequences, CTEs, and Recursion', 'Find runs of dates, identify sessions, and build queries in stages.', [
    lesson('cte', 'Common Table Expressions and Query Scope', "Essential", [27, 108],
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
    lesson('streaks', 'Date Arithmetic and Gaps and Islands', "Essential", [41, 55],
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
    lesson('sessions', 'Sessionization with LAG and Cumulative SUM', "Essential", [116, 63],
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
    lesson("fill", "Forward Fill with COUNT and MAX", "Standard", [30],
      "Carry the most recent known value through a run of missing observations.",
      [
        "COUNT(value) increases on a known value and stays fixed on NULL. As a running count it labels each known value and the missing rows that follow it with the same group number.",
        "Each labeled group has a single known value. MAX within that group copies it onto all members. A running MAX over the entire history would fail when the value decreases."
      ],
      example("Recover a changing setting", "Fill missing levels from earlier observations of the same device. Leave leading gaps empty.",
        table("settings", "device|seq|level", [[1,1,null],[1,2,9],[1,3,null],[1,4,4],[1,5,null],[2,1,null]]),
        sql(`
WITH runs AS (
  SELECT *, COUNT(level) OVER (
    PARTITION BY device ORDER BY seq ROWS UNBOUNDED PRECEDING
  ) AS grp
  FROM settings
)
SELECT device, seq, grp, MAX(level) OVER (PARTITION BY device, grp) AS filled
FROM runs ORDER BY device, seq;`),
        table("Result", "device|seq|grp|filled", [[1,1,0,null],[1,2,1,9],[1,3,1,9],[1,4,2,4],[1,5,2,4],[2,1,0,null]]),
        "At sequence 4 the group changes to 2, so 4 displaces 9. Device 2 starts its own group 0. No value crosses the device boundary."
      )
    ),
    lesson("interval-islands", "Interval Merging and Running MAX", "Standard", [129,90],
      "Combine overlapping intervals even when a short interval sits inside a long one.",
      [
        "Sort by start. The covered region ends at the largest end seen so far. LAG(end) sees just one interval and can miss coverage from an earlier, longer one.",
        "Stop the MAX frame one row before the current row. Mark a new island when the next start exceeds that prior maximum. Use >= instead of > to keep touching half-open intervals separate."
      ],
      example("Merge service coverage", "Combine overlapping or touching ranges on a single timeline. Each ID is unique.",
        table("spans", "id|lo|hi", [[1,1,8],[2,2,3],[3,6,9],[4,9,10],[5,12,14]]),
        sql(`
WITH prior AS (
  SELECT *, MAX(hi) OVER (
    ORDER BY lo, id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
  ) AS edge FROM spans
), numbered AS (
  SELECT *, SUM(CASE WHEN edge IS NULL OR lo > edge THEN 1 ELSE 0 END)
    OVER (ORDER BY lo, id ROWS UNBOUNDED PRECEDING) AS grp
  FROM prior
)
SELECT MIN(lo) AS start_at, MAX(hi) AS end_at
FROM numbered GROUP BY grp ORDER BY start_at;`),
        table("Running boundary before each interval", "id|lo|prior edge|group", [[1,1,null,1],[2,2,8,1],[3,6,8,1],[4,9,9,1],[5,12,10,2]]),
        table("Result", "start_at|end_at", [[1,10],[12,14]]),
        "Before interval 3, the previous end is 3 but the covered edge is 8. Start 6 still belongs to the first island. For many resources, partition both windows by resource and include it in GROUP BY."
      )
    ),
    lesson('recursive', 'Recursive CTEs, Anchors, and Termination', "Optional", [113],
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
    lesson('rewrites', 'Indexable Predicates and Query Equivalence', "Standard", [119, 108],
      'Rewrite predicates to support available access paths while preserving the same rows.',
      [
        'An indexable predicate can use an index search condition. A direct equality or range on the indexed column often gives the planner that option. Wrapping a column in a function may require a matching expression index. The planner can still choose a sequential scan based on estimated cost.',
        'Check equivalent rewrites with EXCEPT ALL in both directions. It detects differences in duplicates as well as distinct rows. Test ordering separately if it is part of the contract.'
      ],
      example('Rewrite a monthly timestamp filter', 'Filter the March 2025 rows from an occurred_at timestamp column with a plain B-tree index.',
        sql(`
-- Original query
SELECT event_id FROM events
WHERE DATE_TRUNC('month', occurred_at) = TIMESTAMP '2025-03-01';

-- Range query
SELECT event_id FROM events
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01';`),
        table('Both predicates on timestamp without time zone', 'occurred_at|original|range', [
          ['2025-02-28 23:59:59.999','excluded','excluded'],['2025-03-01 00:00','included','included'],
          ['2025-03-31 23:59:59.999','included','included'],['2025-04-01 00:00','excluded','excluded']
        ]),
        'The range predicate allows an index search over occurred_at. Compare plans with real data before claiming the rewrite is faster. Build time zone-aware bounds first if the timestamp is an instant and the business month is local.'
      )
    ),
    lesson('plans', 'EXPLAIN, Scan Types, and Multicolumn Indexes', "Essential", [119, 115],
      'Read estimates, actual rows, loops, and buffer usage before choosing an index.',
      [
        'EXPLAIN shows the proposed plan and estimates. EXPLAIN (ANALYZE, BUFFERS) executes the query and records actual rows, loops, and buffer activity. A sequential scan reads table pages, an index scan uses index entries to find rows, and a bitmap scan collects row locations before fetching heap pages.',
        'Inspect the node where estimated rows first diverge from actual rows. Actual rows and times are per-loop averages when a node runs repeatedly. PostgreSQL planner cost is a relative unit. Buffer and timing comparisons use representative queries and data.'
      ],
      example('Investigate repeated joins on an event report', 'A report with a region filter and a time range is slower than expected. Inspect the plan before changing indexes.',
        sql(`
EXPLAIN (ANALYZE, BUFFERS)
SELECT e.event_id, d.region
FROM events e JOIN devices d USING (device_id)
WHERE d.region = 'East' AND e.occurred_at >= TIMESTAMP '2025-04-01';`),
        table('Illustrative plan excerpt', 'plan node|estimated rows|actual rows per loop|loops', [['Seq Scan on events',500,120000,1],['Index Scan on devices',1,1,120000],['Nested Loop',500,120000,1]]),
        'The scan estimate of 500 is far below the 120,000 qualifying rows. The inner node runs once per outer row in this plan. Check the statistics and the data distribution. If only a few devices are in the East, an alternative plan could start with those devices and probe events using (device_id, occurred_at). Each probe has an equality key followed by a time range. Compare the resulting plan and results before keeping it.'
      )
    ),
    lesson('partitions', 'Partition Pruning and Planner Statistics', "Standard", [119, 121],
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
    ),
    lesson("keyset", "Keyset Pagination and Composite Ordering", "Standard", [120,110],
      "Resume from the last returned row when sort directions differ.",
      [
        "OFFSET skips rows by position. A large offset can require scanning and discarding much of the prefix. A keyset cursor describes which keys follow the last returned key.",
        "For descending priority, lower priorities follow the cursor. Inside an equal priority, ascending IDs must be greater. A single tuple comparison works for matching directions, so expand mixed directions explicitly. Assume non-NULL keys."
      ],
      example("Continue a priority queue", "The first page ended at priority 5 and ID 13. Return the next two tickets.",
        table("tickets", "id|priority", [[10,5],[13,5],[20,5],[2,4],[21,3]]),
        sql(`
SELECT id, priority FROM tickets
WHERE priority < 5 OR (priority = 5 AND id > 13)
ORDER BY priority DESC, id ASC LIMIT 2;`),
        table("Result", "id|priority", [[20,5],[2,4]]),
        "ID 2 qualifies because its priority is lower. A global id > 13 test would lose it. An index on (priority DESC, id ASC) matches the order. If priorities change during an export, use a stable snapshot for repeatable pages."
      )
    ),
    lesson("join-plans", "Nested Loop, Hash Join, and Merge Join", "Standard", [108,115],
      "Read how a join runs and distinguish extra work from extra result rows.",
      [
        "A nested loop looks for matches for each outer row. A selective outer input and indexed lookups can make that cheap. A hash join builds a lookup table on one input and probes it from the other for equality matches.",
        "A merge join advances through inputs ordered by compatible keys. Existing order can save a sort. Look for repeated inner scans, hash batches or disk sorts in EXPLAIN ANALYZE. All three methods must honor the same duplicate matches."
      ],
      example("Predict the join size before tuning", "How many joined rows does each key contribute? Compare that prediction with the join node in an execution plan.",
        table("items", "ord|line", [[1,1],[1,2],[2,1]]),
        table("payments", "ord|pay", [[1,7],[1,8],[1,9],[2,10]]),
        sql(`
SELECT ord, COUNT(*) AS joined_rows
FROM items JOIN payments USING (ord)
GROUP BY ord ORDER BY ord;`),
        table("Result", "ord|joined_rows", [[1,6],[2,1]]),
        "The join produces seven rows before aggregation. Order 1 contributes 2 × 3. Switching algorithms cannot remove the six combinations. If the report needs one total per order, aggregate each input first."
      )
    )
  ]),
  chapter('analytics', 'Retention, Funnels, Cohorts, and Rolling Metrics', 'Define the population, time windows, and reporting dates before writing SQL.', [
    lesson('cohorts', 'GENERATE_SERIES, Calendar Spines, and Zero Filling', "Essential", [107, 121],
      'Build a complete calendar before calculating row-based calendar metrics.',
      [
        'A date spine has one row for each expected reporting date. CROSS JOIN with entities if each needs its own calendar. Aggregate activity to the spine grain before joining to prevent duplicates. Fill missing observed dates with zero only when absence means no activity.',
        'GENERATE_SERIES emits a start value and advances by a step through an inclusive stop. For a seven-day rolling metric, start the calendar six days before the first requested output. Missing data outside the observation period should remain unknown.'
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
    ),
    lesson("growth", "Period Joins for MoM and YoY Growth", "Essential", [50,60,88],
      "Match the exact comparison period even when a series skips months.",
      [
        "Aggregate to one row per entity and month start. Match the current key to the same entity one month or one year earlier. A LEFT JOIN retains current months without a comparison.",
        "Growth is (current − prior) / prior. A zero prior makes relative growth undefined, even when the absolute change is clear. LAG(value, 12) reaches last year only if every month has one row."
      ],
      example("Annual growth on sparse history", "Report both comparison values and percentage growth for April 2025 at each shop.",
        table("monthly", "shop|month|amount", [[1,"2024-04-01",80],[1,"2025-02-01",60],[1,"2025-04-01",100],[2,"2025-03-01",0],[2,"2025-04-01",40]]),
        sql(`
SELECT c.shop, m.amount AS prev_month, y.amount AS prev_year,
       100.0 * (c.amount - m.amount) / NULLIF(m.amount, 0) AS mom_pct,
       100.0 * (c.amount - y.amount) / NULLIF(y.amount, 0) AS yoy_pct
FROM monthly c
LEFT JOIN monthly m ON m.shop = c.shop AND m.month = c.month - INTERVAL '1 month'
LEFT JOIN monthly y ON y.shop = c.shop AND y.month = c.month - INTERVAL '1 year'
WHERE c.month = DATE '2025-04-01' ORDER BY c.shop;`),
        table("Result", "shop|prev_month|prev_year|mom_pct|yoy_pct", [[1,null,80,null,25],[2,0,null,null,null]]),
        "February cannot stand in for March. Shop 1 still has a valid annual comparison of 20 / 80 = 25%. Shop 2 grew by 40 units from zero, with no defined percentage."
      )
    ),
    lesson("active", "Daily and Rolling Distinct Users", "Standard", [49,94,130],
      "Count each person once across overlapping days without adding daily unique counts.",
      [
        "A daily distinct count forgets who appeared. Summing those counts measures active user-days. For a rolling audience, keep user IDs until the reporting window is known.",
        "Join each reporting date to its lookback interval, then count distinct users. Reduce raw events to user-days first to limit row expansion. A LEFT JOIN preserves dates without activity."
      ],
      example("Two-day active audience", "Report daily and trailing two-day users for each report date, including the current day.",
        table("calendar", "day", [["2025-05-02"],["2025-05-03"]]),
        table("visits", "uid|visited", [[1,"2025-05-01"],[1,"2025-05-02"],[1,"2025-05-02"],[2,"2025-05-02"]]),
        sql(`
WITH daily AS (SELECT DISTINCT uid, visited FROM visits)
SELECT c.day, COUNT(DISTINCT uid) FILTER (WHERE visited = c.day) AS dau,
       COUNT(DISTINCT uid) AS two_day_users
FROM calendar c LEFT JOIN daily d ON d.visited BETWEEN c.day - 1 AND c.day
GROUP BY c.day ORDER BY c.day;`),
        table("Result", "day|dau|two_day_users", [["2025-05-02",2,2],["2025-05-03",0,2]]),
        "May 1 and 2 have daily counts 1 and 2. Their union contains only users 1 and 2. May 3 has no new visits but both users remain in its lookback window."
      )
    ),
    lesson("cohort-age", "Calendar Cohorts and Month Offsets", "Standard", [98,102],
      "Align customers by time since signup, even across a year boundary.",
      [
        "The cohort is a fixed starting group. Age describes time since that start. For calendar month age, map each date to year × 12 + month and subtract the two indices. A one-day gap can cross into month 1.",
        "Count each member once per age. Use the original cohort size for a retention denominator. Show a missing cell as zero only when the full period has been observed."
      ],
      example("December signups in January", "Count active members per observed cohort month. Ignore activity before signup.",
        table("members", "id|joined", [[1,"2024-12-31"],[2,"2024-12-04"]]),
        table("activity", "id|day", [[1,"2025-01-01"],[1,"2025-01-05"],[2,"2024-12-20"],[2,"2025-01-03"]]),
        sql(`
WITH ages AS (
  SELECT id, DATE_TRUNC('month', joined)::date AS cohort,
         12 * (EXTRACT(YEAR FROM day) - EXTRACT(YEAR FROM joined))
            + EXTRACT(MONTH FROM day) - EXTRACT(MONTH FROM joined) AS age
  FROM members JOIN activity USING (id) WHERE day >= joined
)
SELECT cohort, age, COUNT(DISTINCT id) AS active
FROM ages GROUP BY cohort, age ORDER BY cohort, age;`),
        table("Before counting distinct members", "id|month|age", [[1,"Jan 2025",1],[1,"Jan 2025",1],[2,"Dec 2024",0],[2,"Jan 2025",1]]),
        table("Result", "cohort|age|active", [["2024-12-01",0,1],["2024-12-01",1,2]]),
        "January has age 12 + 1 − 12 = 1. Member 1 contributes just once despite two January events. The denominator is two signups, even though only one member was active in December."
      )
    ),
    lesson('retention', 'Cohort Eligibility and Retention Windows', "Essential", [102, 49],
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
    lesson('funnel', 'Ordered Event Matching and LATERAL Joins', "Standard", [101, 62],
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
    )
  ]),
  chapter('metrics', 'Experiment and Business Metrics', 'Make counting units, attribution windows, and denominators explicit.', [
    lesson('business-metrics', 'Metric Grain, Distinct Counts, and Safe Denominators', "Essential", [118, 71],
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
    ),
    lesson("attribution", "Attribution Windows and Conversion Flags", "Standard", [114,61,92],
      "Translate event history into one outcome per eligible assignment.",
      [
        "Choose a time origin, cutoff and counting unit. For a seven-day window beginning at assignment, include the assignment time and exclude the instant seven days later. Restrict the population to assignments with a complete observation window.",
        "EXISTS turns repeated purchases into one yes/no outcome. Keep every eligible assignment, including people with no purchase. Grouping only purchasers would remove non-converters from the denominator."
      ],
      example("Who converted within seven days?", "Data is complete up to April 10 at midnight, exclusive. Use one assignment per user and UTC clock times.",
        table("assignments", "uid|assigned", [[1,"2025-04-01"],[2,"2025-04-01"],[3,"2025-04-05"],[4,"2025-04-03"]]),
        table("orders", "uid|placed", [[1,"2025-04-01"],[1,"2025-04-02"],[2,"2025-04-08"],[3,"2025-04-06"]]),
        sql(`
SELECT a.uid, EXISTS (
  SELECT 1 FROM orders o
  WHERE o.uid = a.uid AND o.placed >= a.assigned
    AND o.placed < a.assigned + INTERVAL '7 days'
) AS converted
FROM assignments a
WHERE a.assigned + INTERVAL '7 days' <= TIMESTAMP '2025-04-10'
ORDER BY a.uid;`),
        table("Result", "uid|converted", [[1,true],[2,false],[4,false]]),
        "User 1 converts once. User 2 purchases exactly at the excluded endpoint. User 3 is still in the observation window and is excluded even though they purchased. User 4 stays in the denominator. Conversion is 1/3."
      )
    ),
    lesson('experiments', 'Assignment Grain and Event Attribution', "Standard", [114],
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
    lesson("allocation", "Proportional Allocation and Rounding", "Optional", [131],
      "Distribute a fixed total across lines and preserve every cent.",
      [
        "Joining an order-level charge onto every line repeats the full charge. Allocate by each line’s share of a positive order total. Compute exact quotas before rounding.",
        "For nonnegative charges in cents, take the floor of each quota. Assign any leftover cents to the largest fractional remainders. Break equal remainders by a stable line key."
      ],
      example("Split a shipping fee", "Allocate 10 cents to three equally priced lines of one order.",
        table("lines", "id|price", [[1,5],[2,5],[3,5]]),
        sql(`
WITH quotas AS (
  SELECT id, 10.0 * price / SUM(price) OVER () AS q FROM lines
), ranked AS (
  SELECT id, FLOOR(q) AS base, 10 - SUM(FLOOR(q)) OVER () AS remaining,
         ROW_NUMBER() OVER (ORDER BY q - FLOOR(q) DESC, id) AS pos
  FROM quotas
)
SELECT id, base + CASE WHEN pos <= remaining THEN 1 ELSE 0 END AS cents
FROM ranked ORDER BY id;`),
        table("Result", "id|cents", [[1,4],[2,3],[3,3]]),
        "Rounding each 3.33 independently would allocate only 9 cents. All remainders tie, so line 1 gets the extra cent. For many orders, partition all three windows by order ID."
      )
    )
  ]),
  chapter('engineering', 'Data Engineering SQL Patterns', 'Build repeatable transformations and preserve history.', [
    lesson('quality', 'Business Keys, Deterministic Deduplication, and Data Checks', "Essential", [105, 123, 115],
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
    lesson("change-detection", "Snapshot Differences and Change Classification", "Essential", [112,115],
      "Identify inserts, updates and deletes without missing NULL transitions.",
      [
        "Use complete snapshots with one row per non-NULL key. Join on the stable key alone. Including a mutable attribute in the join would split an update into a deletion and an insertion.",
        "Compare a row of tracked attributes with IS DISTINCT FROM. Ignore ingestion metadata that changes on every load. Only a complete replacement snapshot supports inferring deletion from absence."
      ],
      example("Produce a change set", "Classify changed accounts while suppressing unchanged rows.",
        table("before_load", "id|city|tier", [[1,null,1],[2,"NY",2],[3,null,1]]),
        table("after_load", "id|city|tier", [[1,"LA",1],[3,null,1],[4,"NY",2]]),
        sql(`
SELECT COALESCE(a.id, b.id) AS id,
       CASE WHEN b.id IS NULL THEN 'insert'
            WHEN a.id IS NULL THEN 'delete'
            ELSE 'update' END AS action
FROM before_load b FULL JOIN after_load a ON a.id = b.id
WHERE b.id IS NULL OR a.id IS NULL
   OR (a.city, a.tier) IS DISTINCT FROM (b.city, b.tier)
ORDER BY id;`),
        table("Result", "id|action", [[1,"update"],[2,"delete"],[4,"insert"]]),
        "Account 1 moved from NULL to LA. Account 3 has NULL on both sides and stays out. On an incremental feed, account 2 might simply have had no new event. Require an explicit delete signal there."
      )
    ),
    lesson('incremental', 'Watermarks, Composite Cursors, and Idempotency', "Essential", [110, 111],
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
        'The tuple comparison uses timestamp first and ID second. A predicate using only updated_at > 10:00 would drop change 43. Persist the checkpoint only after the target write succeeds. A failure between those steps can replay the batch, so a retried write must leave the same state.'
      )
    ),
    lesson("late-data", "Late Arrivals, Lookback Windows, and Backfills", "Essential", [110,123],
      "Use arrival time to discover affected keys and event time to repair the right totals.",
      [
        "Event time tells you which business period owns a fact. Ingestion time tells you when it became visible. A delivery today can invalidate a report published last week.",
        "Select affected dates from new arrivals, then recompute those dates from the complete deduplicated history. Replace affected totals atomically. Adding a recomputed total to the old value would double count on retry."
      ],
      example("Repair a late sales day", "Find affected dates for the April 5 load. Each sale appears once, and its business date never changes.",
        table("sales", "sold|arrived|amount", [["2025-04-01","2025-04-01",30],["2025-04-02","2025-04-02",50],["2025-04-01","2025-04-05",8],["2025-04-05","2025-04-05",10]]),
        sql(`
WITH affected AS (
  SELECT DISTINCT sold FROM sales WHERE arrived = DATE '2025-04-05'
)
SELECT sold, SUM(amount) AS replacement
FROM sales JOIN affected USING (sold)
GROUP BY sold ORDER BY sold;`),
        table("Result", "sold|replacement", [["2025-04-01",38],["2025-04-05",10]]),
        "April 1 needs 30 + 8, not just the new 8. A three-day event-time lookback misses that sale. If a correction moves a sale between dates, repair both dates, including a date left with no rows."
      )
    ),
    lesson('cdc', 'Change Data Capture, MERGE, and UPSERT', "Essential", [111],
      'Apply inserts, updates, and deletes in source order and handle repeated delivery.',
      [
        'Change data capture records operations against source keys. Order by source sequence within a key. If updates carry full after-images, the last event per key describes its final state. Partial updates can require replay or a merge of the changed fields.',
        'An upsert inserts a new key or updates an existing key. PostgreSQL INSERT … ON CONFLICT uses a unique constraint or index. MERGE matches source and target with ON, then applies the first qualifying WHEN action for each candidate, including conditional deletes. Prepare at most one applicable source row per target key. Preserve the last applied sequence, including tombstones if older events could otherwise resurrect deleted rows.'
      ],
      example('Build the application batch from a CDC log', 'Keep the latest full-image change for each account. Preserve operation D so the applying stage sees the deletion.',
        sql(`
SELECT DISTINCT ON (account_id) account_id, source_seq, op, balance
FROM account_events
ORDER BY account_id, source_seq DESC;`),
        table('Latest operation after batch compaction', 'account_id|events in source order|latest op|intended effect', [[1,'I(20), U(25)','U','write 25'],[2,'I(50), D','D','apply deletion'],[3,'D, I(10)','I','write 10']]),
        'Keeping only active rows from the compacted batch answers a snapshot-style question. Applying changes to an existing table needs the delete signal too. Compare the incoming sequence to the last applied sequence when replay is possible.'
      ),
      example("Apply only newer versions", "Account state has a primary key on id and a non-NULL sequence. Each batch contains one full image per key. Keep a tombstone for a deletion.",
        table("account_state", "id|seq|deleted", [[1,9,false],[2,3,false]]),
        table("batch", "id|seq|deleted", [[1,8,true],[2,5,true],[3,1,false]]),
        sql(`
WITH applied AS (
  INSERT INTO account_state AS t (id, seq, deleted)
  SELECT id, seq, deleted FROM batch
  ON CONFLICT (id) DO UPDATE
    SET seq = EXCLUDED.seq, deleted = EXCLUDED.deleted
    WHERE EXCLUDED.seq > t.seq
  RETURNING id, seq, deleted
)
SELECT * FROM applied ORDER BY id;`),
        table("Result", "id|seq|deleted", [[2,5,true],[3,1,false]]),
        "EXCLUDED is the proposed row. Account 1 is stale and produces no RETURNING row. Account 2 keeps sequence 5 even after deletion, blocking an older replay. Replaying the same batch writes nothing. This write example needs a writable database. Site exercises use read-only queries."
      )
    ),
    lesson('scd', 'SCD Type 2, NULL-Safe Comparisons, and Temporal Joins', "Essential", [112, 109],
      'Preserve historical versions, detect changes, and join facts to the version valid at event time.',
      [
        'A Type 2 dimension stores one row per version, identified by a version key and a natural entity key. Each version is valid from its start through its exclusive end. The current row can use NULL for an open end. Close the old version and insert the new one atomically.',
        'Compare nullable attributes with IS DISTINCT FROM to detect changes between NULL and a value while treating two NULLs as unchanged. Validate that intervals do not overlap and that at most one row is current per entity.'
      ],
      example('Find the customer region at purchase time', 'Return each purchase with the customer region valid at the purchase timestamp, preserving purchases whose dimension version has not arrived.',
        table('customer_dim', 'customer_id|region|valid_from|valid_to', [[7,'East','2025-01-01','2025-07-01'],[7,'West','2025-07-01',null]]),
        sql(`
SELECT f.purchase_id, f.customer_id, f.purchased_at::date AS purchase_day, d.region
FROM purchases f LEFT JOIN customer_dim d
  ON f.customer_id = d.customer_id
 AND f.purchased_at >= d.valid_from
 AND (d.valid_to IS NULL OR f.purchased_at < d.valid_to)
ORDER BY f.purchase_id;`),
        table('Result at the history boundary', 'purchase_id|customer_id|purchase_day|region', [[101,7,'2025-06-30','East'],[102,7,'2025-07-01','West'],[103,9,'2025-07-01',null]]),
        'The exclusive end prevents the July 1 purchase from matching both versions. If a correction arrives inside a historical interval, a backfill may need to split the interval and revalidate affected fact matches.'
      )
    ),
    lesson("json", "JSONB Extraction and LATERAL Array Expansion", "Optional", [132],
      "Turn nested payloads into typed records while preserving empty parents.",
      [
        "The -> operator returns JSON, while ->> returns text. Cast extracted text before arithmetic. A missing key yields SQL NULL. An explicit JSON null differs from SQL NULL when using ->.",
        "jsonb_array_elements produces one row per array element. LEFT JOIN LATERAL ... ON TRUE keeps parents with no elements. Count a child value rather than the placeholder row."
      ],
      example("Units in a nested order", "Each payload has a lines array of objects with integer quantities. Include empty orders.",
        table("inbox", "id|payload", [[1,"{\"lines\":[{\"qty\":2},{\"qty\":3}]}"],[2,"{\"lines\":[]}"]]),
        sql(`
SELECT i.id, COUNT(x.line) AS line_count,
       COALESCE(SUM((x.line ->> 'qty')::int), 0) AS units
FROM inbox i
LEFT JOIN LATERAL jsonb_array_elements(i.payload -> 'lines') AS x(line)
  ON TRUE
GROUP BY i.id ORDER BY i.id;`),
        table("Result", "id|line_count|units", [[1,2,5],[2,0,0]]),
        "Order 1 expands to two rows with quantities 2 and 3. Order 2 retains one placeholder and zero children. A second independent array would multiply those rows, so aggregate each array separately."
      )
    )
  ])
];

const related = {
  select: [4, 19, 21, 74],
  dates: [6, 15, 38, 46, 60, 74, 82, 88, 91],
  'join-types': [9, 34, 47, 56, 67, 69, 72, 73, 75, 77, 81, 95, 106],
  'join-filter': [29, 44, 65, 69, 75, 81, 118, 121],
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
  frames: [30, 31, 51, 52, 57, 85, 91, 107, 134],
  'running-total': [31, 51, 57, 116],
  'moving-average': [107, 117],
  'window-share': [39, 47],
  'self-join': [56, 90, 95],
  'group-max': [24, 64, 79],
  count: [1, 16, 29, 75, 118],
  pivot: [5, 13],
  'change-detection': [111, 122],
  'cohort-age': [49, 94],
  'late-data': [111, 115],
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
    practice: [...new Set([...part.learn, ...(related[part.id] ?? [])])].sort((a, b) => a - b)
  }))
);
