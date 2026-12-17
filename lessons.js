const table = (title, columns, rows) => ({ title, columns: columns.split('|'), rows });
const sql = query => ({ sql: query.trim() });
const example = (title, question, ...blocks) => ({ title, question, blocks });
const lesson = (id, title, priority, learn, summary, concepts, ...examples) => ({
  id, title, priority, learn, summary, concepts, examples
});
const chapter = (id, title, summary, parts) => ({ id, title, summary, parts });

export const chapters = [
  chapter("fundamentals", "SQL Foundations", "Review the query clauses, expressions, and date operations used throughout the course.", [
    lesson("select", "SELECT, FROM, WHERE, ORDER BY and LIMIT", "Essential", [1001,1002],
      "Select columns, filter individual rows and return a reproducible first page.",
      [
        "FROM names the table. SELECT lists columns. Use = for equality and single quotes around text, as in WHERE state = 'open'.",
        table("How to read this query", "Step|Clause|Effect", [[1,"FROM tickets","Start with every ticket."],[2,"WHERE team_id = 8","Keep rows for team 8."],[3,"SELECT ticket_id AS id, priority","Choose two columns and rename the first."],[4,"ORDER BY priority DESC, id ASC","Highest priority first. Break ties by smaller ID."],[5,"LIMIT 2","Return at most two rows."]]),
        "AS renames a column in the output. ORDER BY can use that label. WHERE uses the original column name.",
        "ASC puts smaller values first. DESC puts larger ones first. ASC is the default. LIMIT without a sort can return any matching rows.",
        "SELECT * returns all columns. Listing only the columns you need gives the result a predictable shape."
      ],
      example("Choose two tickets", "Show the two highest priorities on team 8. Return the smaller ticket ID first when priorities tie.",
        table("tickets", "ticket_id|team_id|priority", [[13,8,5],[12,9,9],[14,8,4],[10,8,5]]),
        sql(`SELECT ticket_id AS id, priority
FROM tickets
WHERE team_id = 8
ORDER BY priority DESC, id ASC
LIMIT 2;`),
        table("After filtering and sorting", "id|priority|position", [[10,5,1],[13,5,2],[14,4,3]]),
        table("After LIMIT", "id|priority", [[10,5],[13,5]]),
        "Ticket 12 has the highest priority overall. Its team is 9, so it never enters the sort."
      )
    ),
    lesson("distinct", "DISTINCT and Selected Columns", "Essential", [1005],
      "Predict which duplicates disappear when you choose different columns.",
      [
        "DISTINCT compares all selected columns together. Columns left out of SELECT do not affect the comparison.",
        table("Two purchases from the same customer", "id|customer|store|amount", [[101,"Maya","East",60],[102,"Maya","East",40]]),
        table("Change only the selected columns", "Selection|Rows returned", [["DISTINCT customer","Maya"],["DISTINCT customer, store","Maya / East"],["DISTINCT customer, amount","Maya / 40 and Maya / 60"]])
      ],
      example("One row per customer and store", "List each customer and store combination once.",
        table("purchases", "id|customer|store|amount", [[101,"Maya","East",60],[102,"Maya","East",40],[103,"Maya","West",60]]),
        sql(`SELECT DISTINCT customer, store
FROM purchases
ORDER BY customer, store;`),
        table("Result", "customer|store", [["Maya","East"],["Maya","West"]]),
        "The East purchases project to the same pair. Neither amount survives because the query never selects amount."
      )
    ),
    lesson("predicates", "Comparisons, AND, OR, NOT, IN and BETWEEN", "Essential", [1003],
      "Combine conditions without letting one branch bypass a filter.",
      [
        "Use single quotes for text. Compare numbers directly.",
        table("Building a condition", "Expression|Meaning", [["x = 5 / x <> 5","Equal to 5 / different from 5"],["x > 5 / x >= 5","Above 5 / at least 5"],["x < 5 / x <= 5","Below 5 / at most 5"],["x BETWEEN 2 AND 4","Includes 2 and 4"],["state IN ('open', 'queued')","Either listed value matches"],["NOT A","Reverse a true or false condition"],["A AND B / A OR B","Both true / at least one true"]]),
        "NOT binds before AND, then OR. Use parentheses to make alternatives explicit."
      ],
      example("Filtering with AND, OR, and BETWEEN", "Keep open or queued tickets in teams 2 through 4, inclusive.",
        table("queue", "id|team|state", [[1,1,"open"],[2,2,"open"],[3,4,"queued"],[4,3,"closed"]]),
        sql(`SELECT id FROM queue
WHERE (state = 'open' OR state = 'queued')
  AND team BETWEEN 2 AND 4
ORDER BY id;`),
        table("Result", "id", [[2],[3]]),
        "AND binds more tightly than OR. Without parentheses, open ticket 1 bypasses the team filter. The grouped condition can also be written as state IN ('open', 'queued')."
      )
    ),
    lesson("nulls", "NULL, Three-Valued Logic and IS DISTINCT FROM", "Essential", [4,1004,135],
      "Test for missing values and distinguish unknown from false.",
      [
        "NULL means no known value. WHERE keeps only TRUE. A row whose condition is FALSE or UNKNOWN drops out.",
        table("Ordinary comparisons", "x|x = 0|x <> 0|x IS NULL|x IS NOT NULL", [[0,true,false,false,true],[5,false,true,false,true],[null,"unknown","unknown",true,false]]),
        "NOT UNKNOWN stays UNKNOWN. Use IS NULL to find missing values. Two missing values form one duplicate group under DISTINCT.",
        table("Comparing for changes", "old|new|IS DISTINCT FROM|IS NOT DISTINCT FROM", [[5,5,false,true],[5,0,true,false],[null,5,true,false],[null,null,false,true]]),
        "ORDER BY x NULLS LAST places missing values after known values. NULLS FIRST places them before known values."
      ],
      example("Find unassigned tickets", "Return tickets without an owner.",
        table("tickets", "id|owner", [[1,"Kim"],[2,null],[3,"Rae"]]),
        sql(`SELECT id FROM tickets
WHERE owner IS NULL
ORDER BY id;`),
        table("Result", "id", [[2]]),
        "owner = NULL would evaluate to UNKNOWN on all three rows."
      ),
      example("Which discounts differ from zero?", "Compare ordinary inequality with a rule that also includes missing discounts.",
        table("offers", "id|discount", [[1,10],[2,0],[3,null]]),
        sql(`SELECT id, discount, discount = 0 AS zero,
       NOT (discount = 0) AS nonzero,
       discount IS DISTINCT FROM 0 AS different
FROM offers ORDER BY id;`),
        table("Result", "id|discount|zero|nonzero|different", [[1,10,false,true,true],[2,0,true,false,false],[3,null,null,null,true]]),
        "WHERE discount <> 0 keeps only row 1. Row 3 might have a zero discount, so the comparison cannot establish a match. WHERE discount IS DISTINCT FROM 0 keeps rows 1 and 3."
      ),
      example("Repeated missing values", "Which destinations remain after removing duplicates?",
        table("stops", "route|destination", [["A",null],["A",null],["A","West"],["B",null]]),
        sql(`SELECT DISTINCT route, destination FROM stops
ORDER BY route, destination NULLS LAST;`),
        table("Result", "route|destination", [["A","West"],["A",null],["B",null]])
      )
    ),
    lesson("case", "CASE, WHEN and ELSE", "Essential", [1006],
      "Assign one label to each row using ordered rules.",
      [
        "CASE checks WHEN branches from top to bottom. The first TRUE branch wins. Without ELSE, an unmatched row gets NULL.",
        table("Order the branches", "Test|Label|Example", [["score IS NULL","missing",null],["score >= 90","high",95],["score >= 60","pass",75],["ELSE","retry",42]])
      ],
      example("Label test results", "Keep one label per score.",
        table("tests", "id|score", [[1,95],[2,75],[3,42],[4,null]]),
        sql(`SELECT id,
       CASE WHEN score IS NULL THEN 'missing'
            WHEN score >= 90 THEN 'high'
            WHEN score >= 60 THEN 'pass'
            ELSE 'retry' END AS result
FROM tests ORDER BY id;`),
        table("Result", "id|result", [[1,"high"],[2,"pass"],[3,"retry"],[4,"missing"]]),
        "95 passes both thresholds. Reversing the two numeric branches would label it pass."
      )
    ),
    lesson("expressions", "COALESCE, NULLIF, CAST and ROUND", "Essential", [1007],
      "Handle missing values and protect a division without losing fractions.",
      [
        "Use +, −, * and / for arithmetic. In PostgreSQL, integer division drops the fractional part.",
        table("One expression at a time", "Expression|Meaning|Result", [["COALESCE(NULL, 0)","First non-NULL argument",0],["COALESCE(5, 0)","Stop at the first known value",5],["NULLIF(0, 0)","Equal inputs give NULL",null],["NULLIF(5, 0)","Otherwise keep the first input",5],["1 / 4","Divide two integers",0],["CAST(1 AS numeric) / 4","Convert before division",0.25],["ROUND(1::numeric / 3, 2)","Keep two decimal places",0.33]]),
        "::numeric is shorthand for CAST(... AS numeric). Dividing by NULL returns NULL, so NULLIF(denominator, 0) prevents a zero divisor."
      ],
      example("Conversion rates for quiet stores", "Label missing traffic separately from a day with no visitors and keep a measured zero.",
        table("traffic", "store|sales|visits", [[1,1,4],[2,0,4],[3,0,0],[4,0,null]]),
        sql(`SELECT store,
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
    lesson("strings", "TRIM, LOWER, UPPER, SPLIT_PART and Pattern Matching", "Standard", [1008],
      "Normalize a text field and match an entire word or a pattern.",
      [
        table("Text operations", "Expression|Meaning|Result", [["TRIM('  Ny  ')","Remove spaces at both ends","Ny"],["LOWER('Ny')","Convert to lowercase","ny"],["UPPER('Ny')","Convert to uppercase","NY"],["SPLIT_PART('NY:east', ':', 2)","Take field 2, counting from 1","east"],["'AB7' LIKE 'AB_'","_ matches one character",true],["'Queue' ILIKE 'qu%'","% matches any suffix. ILIKE ignores case.",true],["'NY:1' ~ '^[^:]+:[^:]+$'","Match two nonempty fields separated by one colon",true]]),
        "LIKE is case-sensitive here. Use ~ for a regular expression. In the pattern below, ^ and $ anchor the ends and [^:]+ matches one or more characters other than a colon."
      ],
      example("Extract the service name", "Keep tags ending in :live regardless of case. Show the first field in lowercase.",
        table("tags", "id|raw", [[1," Mail:Live "],[2,"Web:dev"],[3,"ETL:LIVE"]]),
        sql(`SELECT id, LOWER(SPLIT_PART(TRIM(raw), ':', 1)) AS service
FROM tags WHERE TRIM(raw) ILIKE '%:live'
ORDER BY id;`),
        table("Result", "id|service", [[1,"mail"],[3,"etl"]])
      ),
      example("Route tagged alerts", "Keep two-field tags whose second field is exactly urgent after cleanup. The first field must contain a non-space character.",
        table("alerts", "id|tag", [[1," NY : Urgent "],[2,"LA:nonurgent"],[3,"CA:urgent:old"],[4," :urgent"]]),
        sql(`SELECT id, UPPER(TRIM(SPLIT_PART(tag, ':', 1))) AS site
FROM alerts
WHERE tag ~ '^[^:]+:[^:]+$'
  AND TRIM(SPLIT_PART(tag, ':', 1)) <> ''
  AND LOWER(TRIM(SPLIT_PART(tag, ':', 2))) = 'urgent'
ORDER BY id;`),
        table("Result", "id|site", [[1,"NY"]]),
        "ILIKE '%urgent%' would admit “nonurgent”. The anchors enforce two fields, and the first-field check catches a site made entirely of spaces."
      )
    ),
    lesson("dates", "DATE, TIMESTAMP, INTERVAL, DATE_TRUNC and EXTRACT", "Essential", [1009,1029],
      "Filter a calendar period, shift dates and extract date parts.",
      [
        table("Choose a type", "Type|Represents|Example", [["DATE","Calendar date","2025-03-31"],["TIMESTAMP","Local date and clock time","2025-03-31 15:00"],["TIMESTAMPTZ","An instant with a zone-aware interpretation","2025-03-31 15:00+00"],["INTERVAL","An offset","1 month"]]),
        table("For d = March 31, 2025 and t = March 31 at 15:00", "Expression|Meaning|Result", [["d + 1","Shift a date by one day","2025-04-01"],["d - DATE '2025-03-01'","Elapsed days",30],["t + INTERVAL '1 hour'","Shift a timestamp","Mar 31, 16:00"],["DATE_TRUNC('month', t)::date","Start of the period as a date","2025-03-01"],["EXTRACT(MONTH FROM d)","Month number",3],["EXTRACT(YEAR FROM d)","Calendar year",2025],["DATE_TRUNC('week', t)::date","Monday of the week","2025-03-31"]]),
        "Use an inclusive start and exclusive end for timestamps. A last-day midnight upper bound would miss most of that day."
      ],
      example("Assign March events to their reporting month", "For timestamp values stored in local business time, select March 2025 events and label them with the month start.",
        sql(`SELECT event_at, DATE_TRUNC('month', event_at)::date AS month_start
FROM events
WHERE event_at >= TIMESTAMP '2025-03-01'
  AND event_at <  TIMESTAMP '2025-04-01'
ORDER BY event_at;`),
        table("March predicate evaluated at the boundaries", "event_at|included|month_start", [["2025-02-28 23:59:59.999","no","—"],["2025-03-01 00:00:00","yes","2025-03-01"],["2025-03-31 23:59:59.999","yes","2025-03-01"],["2025-04-01 00:00:00","no","—"]]),
        "The interval ends exactly at April 1 midnight. The last fraction of a second in March still qualifies."
      ),
      example("Follow-up dates", "Show a date seven days after signup and its year.",
        table("members", "id|joined", [[1,"2025-12-29"],[2,"2026-01-01"]]),
        sql(`SELECT id, joined + 7 AS due,
       EXTRACT(YEAR FROM joined + 7) AS due_year
FROM members ORDER BY id;`),
        table("Result", "id|due|due_year", [[1,"2026-01-05",2026],[2,"2026-01-08",2026]])
      )
    ),
    lesson("timezone", "AT TIME ZONE and Local Date Boundaries", "Standard", [1010],
      "Turn an instant into the right business date, including daylight-saving changes.",
      [
        table("AT TIME ZONE", "Input|Operation|Output", [["Instant at 05:00 UTC","Display in Toronto on March 9, 2025","Local midnight"],["Toronto midnight","Interpret in Toronto on March 9, 2025","05:00 UTC"]]),
        "Convert both local midnights separately. A daylight-saving change can make a local day 23 or 25 hours long."
      ],
      example("Toronto reporting day", "Select events on March 9 in Toronto. The input times are UTC instants.",
        table("events", "id|ts", [[1,"2025-03-09 04:59+00"],[2,"2025-03-09 05:00+00"],[3,"2025-03-10 03:59+00"],[4,"2025-03-10 04:00+00"]]),
        sql(`SELECT id, (ts AT TIME ZONE 'America/Toronto')::date AS local_day
FROM events
WHERE ts >= TIMESTAMP '2025-03-09' AT TIME ZONE 'America/Toronto'
  AND ts <  TIMESTAMP '2025-03-10' AT TIME ZONE 'America/Toronto'
ORDER BY id;`),
        table("Result", "id|local_day", [[2,"2025-03-09"],[3,"2025-03-09"]]),
        "The UTC bounds are 05:00 on March 9 and 04:00 on March 10. Adding 24 hours to the lower bound would incorrectly keep event 4."
      )
    )
  ]),
  chapter("joins", "Joins and Join Types", "Control matching, missing rows, and the grain of a joined result.", [
    lesson("join-types", "INNER JOIN, LEFT JOIN and RIGHT JOIN", "Essential", [67,1031],
      "Match keys and decide which unmatched rows to preserve.",
      [
        "FROM customers c names this table c. Write c.id to identify its id column. ON specifies a match. USING (id) joins equal, same-named columns and outputs one shared id.",
        table("For customers 1 and 2 and orders from customers 1 and 3", "customers on the left|Customer IDs kept|Missing side", [["INNER JOIN","1","Neither"],["LEFT JOIN","1, 2","Order for 2"],["RIGHT JOIN","1, 3","Customer for 3"]]),
        "JOIN alone means INNER JOIN. Every matching pair produces a row. Unmatched columns on a preserved row contain NULL.",
        "When one table has an alias c, c.* selects all columns from that table."
      ],
      example("Keep only matches", "Which orders have a customer in the directory?",
        table("customers", "customer_id", [[1],[2]]),
        table("orders", "order_id|customer_id", [[11,1],[12,1],[14,3]]),
        sql(`SELECT c.customer_id, o.order_id
FROM customers c
JOIN orders o ON c.customer_id = o.customer_id
ORDER BY c.customer_id, o.order_id;`),
        table("Result", "customer_id|order_id", [[1,11],[1,12]])
      ),
      example("Show orders alongside the customer directory", "The directory contains customers 1 and 2. Preserve both customers even when they have no orders.",
        table("orders", "order_id|customer_id", [[11,1],[12,1],[14,3]]),
        sql(`SELECT c.customer_id, o.order_id
FROM customers c
LEFT JOIN orders o USING (customer_id)
ORDER BY c.customer_id, o.order_id;`),
        table("LEFT JOIN output", "customer_id|order_id", [[1,11],[1,12],[2,null]]),
        "Customer 1 appears twice. Customer 2 appears with NULL because the left table is preserved. Order 14 has no matching left row."
      ),
      example("Keep every order", "Use the same two tables. Which order has no known customer?",
        sql(`SELECT o.order_id, c.customer_id
FROM customers c RIGHT JOIN orders o ON c.customer_id = o.customer_id
ORDER BY o.order_id;`),
        table("RIGHT JOIN output", "order_id|customer_id", [[11,1],[12,1],[14,null]]),
        "Order 14 is preserved because orders is on the right."
      )
    ),
    lesson("join-filter", "ON versus WHERE in an Outer Join", "Essential", [1015,3],
      "Apply a right-side condition without dropping unmatched left rows.",
      [
        table("A customer has only pending orders", "Condition location|Outcome", [["ON ... AND status = paid","No match. The customer remains with NULL order fields."],["WHERE status = paid","The pending order fails and the customer disappears."]]),
        "ON decides which rows can match. WHERE filters the completed join. To keep only unmatched rows, test a non-nullable right key with IS NULL."
      ],
      example("Keep unpaid customers visible", "Show paid order IDs beside every customer. Include customers without paid orders.",
        table("customers", "id", [[1],[2],[3]]),
        table("orders", "id|customer_id|status", [[11,1,"paid"],[12,2,"pending"]]),
        sql(`SELECT c.id, o.id AS paid_order
FROM customers c LEFT JOIN orders o
  ON o.customer_id = c.id AND o.status = 'paid'
ORDER BY c.id, o.id;`),
        table("Result", "id|paid_order", [[1,11],[2,null],[3,null]]),
        "Customer 2 has only a pending order. Customer 3 has no orders. Both survive."
      )
    ),
    lesson("self-join", "Self Joins and Unique Pairs", "Standard", [11,1016],
      "Give one table two roles and control the direction of each match.",
      [
        table("Choose a pairing rule", "Question|Join condition", [["Who manages this person?","e.manager_id = m.id"],["All other items in a group","a.id <> b.id"],["One row per unordered pair","a.id < b.id"]]),
        "Use two aliases for one table. Role-based relationships are directional. Use a strict key order only when reversing a pair would be redundant."
      ],
      example("Find the manager", "Show employees who have a recorded manager.",
        table("staff", "id|manager_id|name", [[1,null,"Jo"],[2,1,"Kim"],[3,1,"Pat"]]),
        sql(`SELECT e.name AS employee, m.name AS manager
FROM staff e JOIN staff m ON e.manager_id = m.id
ORDER BY e.id;`),
        table("Result", "employee|manager", [["Kim","Jo"],["Pat","Jo"]])
      ),
      example("Pair teammates once", "Return distinct pairs on the same team, smaller ID first.",
        table("players", "id|team", [[1,"A"],[2,"A"],[3,"A"],[4,"B"]]),
        sql(`SELECT a.id AS first_id, b.id AS second_id
FROM players a JOIN players b
  ON a.team = b.team AND a.id < b.id
ORDER BY a.id, b.id;`),
        table("Result", "first_id|second_id", [[1,2],[1,3],[2,3]]),
        "The strict comparison removes both (1, 1) and the reverse pair (2, 1)."
      )
    ),
    lesson("intervals", "Non-Equi Joins and Half-Open Intervals", "Standard", [1018],
      "Compare interval bounds and control how often a matched pair is counted.",
      [
        "A join can compare ranges. Treat each booking as [start, end). A missing end means the booking continues indefinitely.",
        table("Against 10:00–11:00", "Other booking|Overlap?|Why", [["09:30–10:30","Yes","Both start before the other ends."],["11:00–12:00","No","Touching endpoints are excluded."],["10:30–open","Yes","The second booking has no end."]]),
        "Require both comparisons. For each missing end, allow that comparison with IS NULL."
      ],
      example("Find conflicting reservations", "Emit each pair of overlapping bookings for the same resource once.",
        table("Comparison with booking 1, [10:00, 11:00)", "other booking|interval|overlap", [[2,"[09:45, 10:15)","yes"],[3,"[11:00, 12:00)","no"],[4,"[10:30, open)","yes"]]),
        sql(`SELECT a.id AS first_id, b.id AS second_id
FROM bookings a JOIN bookings b
  ON a.resource_id = b.resource_id AND a.id < b.id
 AND (b.ends_at IS NULL OR a.starts_at < b.ends_at)
 AND (a.ends_at IS NULL OR b.starts_at < a.ends_at)
ORDER BY a.id, b.id;`),
        "For booking 1, the matching pairs are (1, 2) and (1, 4). The strict comparisons exclude booking 3 from this pair list.",
        table("All matching pairs for the four bookings", "first_id|second_id", [[1,2],[1,4],[3,4]])
      )
    ),
    lesson("cross-join", "CROSS JOIN and Missing Combinations", "Standard", [1017],
      "Build the rows a report expects before looking for absent facts.",
      [
        "CROSS JOIN makes every possible pair. Two sites and two shifts produce four expected rows.",
        table("Look for gaps", "Stage|Rows", [["Sites × shifts","(1, am), (1, pm), (2, am), (2, pm)"],["Observed pairs","(1, am), (2, pm)"],["Unmatched pairs","(1, pm), (2, am)"]]),
        "Start from the expected grid. A LEFT JOIN reveals missing pairs when the matched key is NULL."
      ],
      example("Find a reporting gap", "Return each site and shift with no check-in.",
        table("sites", "site", [[1],[2]]),
        table("shifts", "shift", [["am"],["pm"]]),
        table("checkins", "site|shift", [[1,"am"],[1,"am"],[2,"pm"]]),
        sql(`SELECT s.site, t.shift
FROM sites s CROSS JOIN shifts t
LEFT JOIN checkins c ON c.site = s.site AND c.shift = t.shift
WHERE c.site IS NULL
ORDER BY s.site, t.shift;`),
        table("Expected grid before filtering", "site|shift|has check-in", [[1,"am",true],[1,"pm",false],[2,"am",false],[2,"pm",true]]),
        table("Result", "site|shift", [[1,"pm"],[2,"am"]]),
        "Four expected combinations minus two distinct observed pairs leaves two gaps. Subtracting three check-in rows would give the wrong count."
      )
    ),
    lesson("full-join", "FULL OUTER JOIN and Reconciliation", "Essential", [1035,53],
      "Separate missing keys from changed measures on either side of a load.",
      [
        "FULL JOIN keeps every match and unmatched rows from either side. The example assumes one row per non-NULL key in each input.",
        table("Reading a joined key", "Left key|Right key|Meaning", [["A",null,"Missing from the load"],[null,"D","Unexpected in the load"],["B","B","Compare the values"]]),
        "COALESCE selects the available key. Compare the measures only after checking which side is present."
      ],
      example("Compare two daily extracts", "Report only missing, unexpected or changed SKUs. NULL units mean unknown.",
        table("expected", "sku|units", [["A",0],["B",null],["C",8]]),
        table("loaded", "sku|units", [["B",0],["C",8],["D",3]]),
        sql(`SELECT COALESCE(e.sku, l.sku) AS sku,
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
  chapter("aggregation", "Aggregations, GROUP BY, and HAVING", "Define reporting grain and compute counts, ratios, and distributions.", [
    lesson("groups", "GROUP BY and Output Grain", "Essential", [1036],
      "Decide what one row represents before calculating any totals.",
      [
        "GROUP BY collects rows with the same key. The output has one row for each key, even if the key occurs many times.",
        table("Three purchases", "id|store|item", [[1,"East","Tea"],[2,"East","Tea"],[3,"East","Rice"]]),
        table("How the key changes the result", "Group by|Groups|Output rows", [["store","East",1],["store, item","East / Rice and East / Tea",2],["id","1, 2 and 3",3]]),
        "Which ID would East / Tea show? There are two. Leave id out when the output represents a store and item.",
        "An aggregate function calculates one result from many rows. The next lessons introduce these functions one at a time."
      ],
      example("List the combinations sold", "Which items were sold in each store in the purchases above?",
        sql(`SELECT store, item
FROM purchases
GROUP BY store, item
ORDER BY store, item;`),
        table("Result", "store|item", [["East","Rice"],["East","Tea"]]),
        "SELECT DISTINCT store, item gives the same pairs here. Grouping also lets us calculate one value per group in the next lesson."
      )
    ),
    lesson("count", "COUNT(*), COUNT(column) and COUNT(DISTINCT)", "Essential", [1011,1012],
      "Count rows, known values or unique people, with and without groups.",
      [
        "COUNT returns a number. Without GROUP BY it summarizes the entire filtered input. With GROUP BY it starts over for each group.",
        table("For member values 7, 7, NULL, 8", "Expression|Meaning|Result", [["COUNT(*)","All four rows",4],["COUNT(member)","Known entries 7, 7 and 8",3],["COUNT(DISTINCT member)","Different known values 7 and 8",2]]),
        "An empty input without grouping returns one count of 0. With grouping, no input means no groups."
      ],
      example("One total for the whole table", "How many visits, identified visits and different known people were recorded?",
        table("visits", "room|member", [["A",7],["A",7],["B",null],["B",8]]),
        sql(`SELECT COUNT(*) AS visits,
       COUNT(member) AS identified,
       COUNT(DISTINCT member) AS people
FROM visits;`),
        table("Result", "visits|identified|people", [[4,3,2]])
      ),
      example("One total per room", "Count the same visits separately by room.",
        table("visits", "room|member", [["A",7],["A",7],["B",null],["B",8]]),
        sql(`SELECT room, COUNT(*) AS visits,
       COUNT(member) AS identified,
       COUNT(DISTINCT member) AS people
FROM visits GROUP BY room ORDER BY room;`),
        table("Result", "room|visits|identified|people", [["A",2,2,1],["B",2,1,1]]),
        "Room A has a repeat. Room B has a missing ID. Both have one known person."
      )
    ),
    lesson("sum", "SUM with GROUP BY", "Essential", [1042,65],
      "Add the recorded amounts in each group.",
      [
        "Each signed amount contributes once. Repeated values count each time.",
        table("For 8, 8, −4, 0 and NULL", "Expression|Meaning|Result", [["SUM(amount)","8 + 8 − 4 + 0",12],["SUM(amount)","If all inputs are NULL",null]])
      ],
      example("SUM by account", "Add the recorded amounts in each group.",
        table("movements", "account|amount", [["A",8],["A",8],["A",-4],["A",0],["A",null],["B",null]]),
        sql(`SELECT account, SUM(amount) AS total
FROM movements
GROUP BY account
ORDER BY account;`),
        table("Result", "account|total", [["A",12],["B",null]]),
        "A refund reduces the total. A group with only missing amounts has no total."
      )
    ),
    lesson("avg", "AVG with GROUP BY", "Essential", [1037],
      "Find the arithmetic mean of the known values.",
      [
        "AVG divides the sum by the number of known values. A zero counts toward the denominator.",
        table("For 8, 8, −4, 0 and NULL", "Expression|Meaning|Result", [["AVG(amount)","12 / 4",3],["AVG(amount)","If all inputs are NULL",null]])
      ],
      example("AVG by account", "Find the arithmetic mean of the known values.",
        table("movements", "account|amount", [["A",8],["A",8],["A",-4],["A",0],["A",null],["B",null]]),
        sql(`SELECT account, ROUND(AVG(amount), 2) AS mean_amount
FROM movements
GROUP BY account
ORDER BY account;`),
        table("Result", "account|mean_amount", [["A",3],["B",null]]),
        "Replacing the missing amount with zero would give 12 / 5 = 2.4. Round after taking the average."
      )
    ),
    lesson("min", "MIN with GROUP BY", "Essential", [1038],
      "Find the smallest known value in each group.",
      [
        "MIN compares values within a group. For dates it gives the earliest known date.",
        table("For 8, 8, −4, 0 and NULL", "Expression|Meaning|Result", [["MIN(amount)","Smallest of 8, 8, −4, 0",-4],["MIN(amount)","If all inputs are NULL",null]])
      ],
      example("MIN by account", "Find the smallest known value in each group.",
        table("movements", "account|amount", [["A",8],["A",8],["A",-4],["A",0],["A",null],["B",null]]),
        sql(`SELECT account, MIN(amount) AS lowest
FROM movements
GROUP BY account
ORDER BY account;`),
        table("Result", "account|lowest", [["A",-4],["B",null]]),
        "The refund is the smallest movement. Zero would be the minimum if the refund were excluded."
      )
    ),
    lesson("max", "MAX with GROUP BY", "Essential", [64,1044],
      "Find the largest known value and handle ties.",
      [
        "MAX returns one value even when several rows tie. For dates it gives the latest known date.",
        table("For 8, 8, −4, 0 and NULL", "Expression|Meaning|Result", [["MAX(amount)","Largest of 8, 8, −4, 0",8],["MAX(amount)","If all inputs are NULL",null]])
      ],
      example("MAX by account", "Find the largest known value and handle ties.",
        table("movements", "account|amount", [["A",8],["A",8],["A",-4],["A",0],["A",null],["B",null]]),
        sql(`SELECT account, MAX(amount) AS highest
FROM movements
GROUP BY account
ORDER BY account;`),
        table("Result", "account|highest", [["A",8],["B",null]]),
        "Both deposits were 8. The result identifies the amount alone. To measure the spread, subtract MIN(amount) from MAX(amount)."
      )
    ),
    lesson("totals", "Comparing Aggregates and Grouping by Expressions", "Essential", [1013,1028],
      "Add values, calculate a mean and locate the endpoints of a group.",
      [
        table("For amounts 0, 6, 6, NULL", "Expression|Meaning|Result", [["SUM(amount)","Add all known values, including repeats. 0 + 6 + 6",12],["AVG(amount)","Divide by the number of known values. 12 / 3",4],["MIN(amount)","Smallest known value. Zero is a real value.",0],["MAX(amount)","Largest known value. A tie still gives one value.",6]]),
        "All four skip NULL inputs and return NULL if there are no known values. A missing value is different from a measured zero."
      ],
      example("Total and mean", "Compare each store’s total with its average per recorded sale.",
        table("sales", "store|amount", [["A",0],["A",6],["A",6],["A",null],["B",null]]),
        sql(`SELECT store, SUM(amount) AS total,
       ROUND(AVG(amount), 2) AS mean
FROM sales GROUP BY store ORDER BY store;`),
        table("Result", "store|total|mean", [["A",12,4],["B",null,null]]),
        "AVG uses three known values for A. Filling the missing amount with zero first would change the average to 3."
      ),
      example("Minimum and maximum", "Find the lowest and highest reading per sensor.",
        table("readings", "sensor|value", [["A",3],["A",8],["A",8],["B",null]]),
        sql(`SELECT sensor, MIN(value) AS lowest, MAX(value) AS highest
FROM readings GROUP BY sensor ORDER BY sensor;`),
        table("Result", "sensor|lowest|highest", [["A",3,8],["B",null,null]]),
        "MAX returns the value 8. It does not identify which row produced it."
      ),
      example("Group by a month", "Combine sales across different days of the same month.",
        table("daily_sales", "day|amount", [["2025-01-01",5],["2025-01-20",7],["2025-02-01",9]]),
        sql(`SELECT DATE_TRUNC('month', day)::date AS month_start,
       SUM(amount) AS total
FROM daily_sales
GROUP BY DATE_TRUNC('month', day)::date
ORDER BY month_start;`),
        table("Result", "month_start|total", [["2025-01-01",12],["2025-02-01",9]])
      )
    ),
    lesson("having", "WHERE, GROUP BY and HAVING", "Essential", [1014,1030],
      "Filter individual rows before grouping and group totals afterward.",
      [
        table("Which rows survive?", "Stage|What it filters|Example", [["WHERE","Individual orders","status = 'paid'"],["GROUP BY","Forms groups","customer_id"],["HAVING","Completed groups","COUNT(*) >= 2"]]),
        "A group count does not exist during WHERE. Repeat its aggregate expression in HAVING. You may use its output alias in ORDER BY."
      ],
      example("Find customers with at least two paid orders", "Count paid orders by customer. Return only customers whose paid count is two or greater.",
        table("orders", "customer_id|order_id|status", [[1,10,"paid"],[1,11,"paid"],[2,12,"pending"],[3,13,"paid"]]),
        sql(`SELECT customer_id, COUNT(*) AS paid_count
FROM orders
WHERE status = 'paid'
GROUP BY customer_id
HAVING COUNT(*) >= 2;`),
        table("Groups before HAVING", "customer_id|paid_count", [[1,2],[3,1]]),
        table("Result", "customer_id|paid_count", [[1,2]]),
        "Customer 2 disappears at WHERE because its only order is pending. Customer 3 reaches GROUP BY and disappears at HAVING with one paid order. Customer 1 survives both tests."
      )
    ),
    lesson("count-join", "Counting Matches after LEFT JOIN", "Essential", [1019],
      "Return zero when a parent has no child rows.",
      [
        "An unmatched parent still contributes one placeholder row. Count a required child key to measure actual matches.",
        table("One unmatched parent", "Expression|Result", [["COUNT(*)",1],["COUNT(child.id)",0]])
      ],
      example("Attendance versus attendance records", "Include empty classes and distinguish check-ins from known attendees.",
        table("classes", "class_id", [[1],[2]]),
        table("visits", "id|class_id|student", [[10,1,7],[11,1,7],[12,1,null]]),
        sql(`SELECT c.class_id, COUNT(*) AS joined_rows, COUNT(v.id) AS visits,
       COUNT(v.student) AS identified, COUNT(DISTINCT v.student) AS people
FROM classes c LEFT JOIN visits v USING (class_id)
GROUP BY c.class_id ORDER BY c.class_id;`),
        table("After LEFT JOIN", "class_id|visit id|student", [[1,10,7],[1,11,7],[1,12,null],[2,null,null]]),
        table("Result", "class_id|joined_rows|visits|identified|people", [[1,3,3,2,1],[2,1,0,0,0]]),
        "Student 7 checked in twice. The anonymous visit counts toward visits alone among the three right-side measures. Class 2 has one placeholder row with every right-side field NULL."
      )
    ),
    lesson("with-basics", "WITH and Common Table Expressions", "Essential", [1033],
      "Give a query result a name and read it in the next step.",
      [
        "A common table expression (CTE) names a result for one statement. Use WITH name AS (...) before the main SELECT.",
        table("Two stages", "Stage|What a row represents", [["Inside WITH","One total per shop"],["Outer query","One shop whose total reaches 50"]])
      ],
      example("Keep large shop totals", "Which shops sold at least 50 units?",
        table("sales", "shop|units", [["A",20],["A",35],["B",40]]),
        sql(`WITH totals AS (
    SELECT shop, SUM(units) AS sold
    FROM sales GROUP BY shop
)
SELECT shop, sold FROM totals
WHERE sold >= 50 ORDER BY shop;`),
        table("totals", "shop|sold", [["A",55],["B",40]]),
        table("Result", "shop|sold", [["A",55]]),
        "Here sold is an input column of the outer query. The same filter inside the grouped query would use HAVING SUM(units) >= 50."
      ),
      example("Count the groups", "How many shops reached 50 units in the same data?",
        sql(`WITH totals AS (
    SELECT shop, SUM(units) AS sold
    FROM sales GROUP BY shop
)
SELECT COUNT(*) AS shops FROM totals WHERE sold >= 50;`),
        table("Result", "shops", [[1]])
      )
    ),
    lesson("two-stage", "Two-Stage Aggregation and Histograms", "Essential", [1,16],
      "Change the unit of analysis from events to entities and then to frequency buckets.",
      [
        "Count events per person first. Then group those results by the count to build a histogram.",
        table("Purchases by Ada, Ada, Ben and Chen", "Step|Group by|Rows", [["Inner query","person","Ada 2, Ben 1, Chen 1"],["Outer query","purchases","1 → 2 people, 2 → 1 person"]]),
        "For a zero bucket, start from the complete roster and count matching IDs after a left join."
      ],
      example("Distribution of support workload", "How many active agents closed one, two or more cases? Show each observed count.",
        table("closed_cases", "agent|case_id", [["A",1],["A",2],["B",3],["C",4],["C",5]]),
        sql(`WITH workload AS (
  SELECT agent, COUNT(*) AS cases FROM closed_cases GROUP BY agent
)
SELECT cases, COUNT(*) AS agents
FROM workload GROUP BY cases ORDER BY cases;`),
        table("workload", "agent|cases", [["A",2],["B",1],["C",2]]),
        table("Result", "cases|agents", [[1,1],[2,2]]),
        "The first stage yields A → 2, B → 1 and C → 2. The second counts A and C together. To include inactive agents, start with the roster and count matched case IDs."
      )
    ),
    lesson("ratios", "FILTER, CASE, and Conditional Aggregation", "Essential", [5,12,14],
      "Compute several metrics from one group and combine rates at the correct grain.",
      [
        "WHERE filters the entire input. FILTER narrows the input of just one aggregate. CASE changes the value supplied by each row.",
        table("Two sales and one refund", "Expression|Meaning|Result", [["COUNT(*)","Every entry",3],["COUNT(*) FILTER (WHERE kind = 'sale')","Only sales",2],["SUM(CASE WHEN kind = 'sale' THEN 1 ELSE 0 END)","Add one for each sale",2]]),
        "For a rate, divide the two counts as decimals and decide how to report a zero denominator."
      ],
      example("Signed movements", "Find the net amount and the number of refunds.",
        table("ledger", "kind|amount", [["sale",10],["refund",3],["sale",7]]),
        sql(`SELECT SUM(CASE WHEN kind = 'refund' THEN -amount
                ELSE amount END) AS net,
       COUNT(*) FILTER (WHERE kind = 'refund') AS refunds
FROM ledger;`),
        table("Result", "net|refunds", [[14,1]])
      ),
      example("Compute sales per view for each store", "Keep stores that appear in the event table, including those with sales and zero views.",
        sql(`WITH counts AS (
    SELECT store_id,
           COUNT(*) FILTER (WHERE kind = 'sale') AS sales,
           COUNT(*) FILTER (WHERE kind = 'view') AS views
    FROM events GROUP BY store_id
)
SELECT store_id, sales::numeric / NULLIF(views, 0) AS sales_per_view
FROM counts ORDER BY store_id;`),
        table("Intermediate counts and final ratio", "store_id|sales|views|sales_per_view", [[1,2,8,0.25],[2,0,4,0],[3,1,0,null]]),
        "Store 2 has a measured rate of zero. Store 3 has no valid denominator. Confirm which sales are eligible before combining rates across stores."
      )
    ),
    lesson("pivot", "Conditional Pivot with MIN, MAX and FILTER", "Standard", [80],
      "Turn category rows into fixed columns and handle duplicate categories deliberately.",
      [
        "Keep one group per entity. Use a different filter for each output column.",
        table("Billing addresses A and B, no support address", "Expression|Meaning|Result", [["MIN(address) FILTER (WHERE role = 'billing')","First in sort order","A"],["MAX(address) FILTER (WHERE role = 'billing')","Last in sort order","B"],["MAX(CASE WHEN role = 'support' THEN address END)","No matching value",null]]),
        "If a role can repeat, specify the selection rule. Keep all roles in the input to preserve entities with no requested role."
      ],
      example("Reshape contact channels", "Return one row per account with separate email and phone columns. Each channel occurs at most once per account.",
        table("contacts", "acct|kind|value", [[1,"phone","555"],[1,"email","a@example.org"],[2,"phone","999"]]),
        sql(`SELECT acct,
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
        "An average of rates gives each group equal influence. A pooled rate gives each observation equal influence.",
        table("Two groups with 1/2 and 9/10 successes", "Question|Calculation|Result", [["Mean group rate","(0.5 + 0.9) / 2","70%"],["Overall success rate","(1 + 9) / (2 + 10)","83.33%"]]),
        "For value-frequency pairs use SUM(value * frequency) / SUM(frequency). Cast before division and guard a zero total weight."
      ],
      example("Fleet-wide failure percentage", "Combine depot failure percentages, ignoring depots with unknown rates or nonpositive volumes.",
        table("depots", "depot|volume|pct", [["A",10,50],["B",90,10],["C",100,null]]),
        sql(`SELECT AVG(pct) AS mean_depot_pct,
       SUM(volume * pct) / NULLIF(SUM(volume), 0) AS item_pct
FROM depots
WHERE pct IS NOT NULL AND volume > 0;`),
        table("Eligible volumes", "depot|items|failures", [["A",10,5],["B",90,9]]),
        table("Result", "mean_depot_pct|item_pct", [[30,14]]),
        "A contributes 5 failures and B contributes 9. The average depot has a 30% rate, while 14 of 100 measured items failed. If raw failed counts exist, divide their total by the measured volume directly."
      )
    ),
    lesson("join-fanout", "Join Cardinality and Pre-Aggregation", "Essential", [108],
      "Find the grain of each input and prevent duplicate contributions to a total.",
      [
        "When two child tables share a parent, each item can match every payment. Sum each child by order before joining.",
        table("One order with two items and three payments", "Method|Rows|Each item counted|Each payment counted", [["Join raw rows",6,"3 times","2 times"],["Join totals",1,"Once","Once"]]),
        "Define both totals in one WITH clause by separating the named queries with a comma."
      ],
      example("Compute units and payments per order", "Order 10 has two item lines and two payments. Include order 11 even when it has neither.",
        table("Bad intermediate result from joining both detail tables on order_id", "line_id|quantity|payment_id|amount", [[1,2,41,60],[1,2,42,40],[2,1,41,60],[2,1,42,40]]),
        "This result sums to 6 units and 200 paid. Aggregate items and payments independently, then join each result back to the order.",
        sql(`WITH item_totals AS (
    SELECT order_id, SUM(quantity) AS units FROM items GROUP BY order_id
), payment_totals AS (
    SELECT order_id, SUM(amount) AS paid FROM payments GROUP BY order_id
)
SELECT o.order_id, COALESCE(i.units, 0) AS units, COALESCE(p.paid, 0) AS paid
FROM orders o
LEFT JOIN item_totals i USING (order_id)
LEFT JOIN payment_totals p USING (order_id)
ORDER BY o.order_id;`),
        table("Output at order grain", "order_id|units|paid", [[10,3,100],[11,0,0]])
      )
    ),
    lesson("distributions", "PERCENTILE_CONT and PERCENTILE_DISC", "Standard", [1020],
      "Compare an interpolated median with a value observed in the data.",
      [
        "WITHIN GROUP (ORDER BY minutes) sorts the known inputs. The fraction 0.5 locates the middle.",
        table("Sorted minutes 2, 4, 8, 20", "Expression|Meaning|Result", [["PERCENTILE_CONT(0.5)","Interpolate between 4 and 8",6],["PERCENTILE_DISC(0.5)","First value at or above 50% cumulative frequency",4]])
      ],
      example("Median of raw values", "Compare the interpolated midpoint to an observed value.",
        table("waits", "minutes", [[2],[4],[8],[20]]),
        sql(`SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY minutes) AS continuous,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY minutes) AS discrete
FROM waits;`),
        table("Result", "continuous|discrete", [[6,4]]),
        "The middle pair is 4 and 8. Interpolation returns 6. The discrete percentile reaches half of the observations at 4."
      )
    ),
    lesson("subtotals", "GROUPING SETS, ROLLUP, and CUBE", "Optional", [133],
      "Build detail rows and subtotals together without confusing a missing label with a total.",
      [
        "GROUPING SETS computes several levels of detail in one query. Empty parentheses mean one grand total.",
        table("Region r and channel c", "Expression|Grouping keys", [["GROUPING SETS ((r), (c))","r and c separately"],["ROLLUP(r, c)","(r, c), (r), ()"],["CUBE(r, c)","(r, c), (r), (c), ()"],["GROUPING(c)","0 if c is a grouping key, 1 if omitted"]]),
        "A NULL channel could be missing in the source or omitted by a subtotal. GROUPING tells you which."
      ],
      example("Channel totals with unknown sources", "Return channel totals and a grand total, keeping unknown sources separate.",
        table("sales", "channel|amount", [["web",7],["web",3],[null,2]]),
        sql(`SELECT channel, GROUPING(channel) AS is_total, SUM(amount) AS revenue
FROM sales
GROUP BY GROUPING SETS ((channel), ())
ORDER BY is_total, channel NULLS LAST;`),
        table("Result", "channel|is_total|revenue", [["web",0,10],[null,0,2],[null,1,12]]),
        "The unknown channel earned 2 and all channels earned 12. COALESCE(channel, 'All') would give both rows the same label. Test GROUPING first."
      )
    )
  ]),
  chapter("subqueries", "Subqueries, NULL, and Set Operations", "Compare rows with groups, test membership, and preserve missing values where they matter.", [
    lesson("scalar", "Scalar and Correlated Subqueries", "Essential", [1043,87],
      "Distinguish the shape of a subquery result from its dependency on an outer row.",
      [
        "A scalar subquery supplies one value. A correlated subquery references the current outer row, for example its team ID.",
        table("A one-column scalar subquery", "Returned rows|Value used", [["None",null],["One row containing 8",8],["Two or more","Error"]]),
        "AVG over an entire table gives one shared benchmark. A filter on the outer team changes the benchmark for each team."
      ],
      example("Compare each employee with their team average", "Return employees who earn strictly more than the mean pay of their own team, including their own pay in that mean.",
        sql(`SELECT e.employee_id
FROM employees e
WHERE e.pay > (
    SELECT AVG(x.pay) FROM employees x WHERE x.team_id = e.team_id
)
ORDER BY e.employee_id;`),
        table("Conceptual comparison before the outer WHERE", "employee_id|team_id|pay|team_average|keep", [[1,8,90,75,"yes"],[2,8,60,75,"no"],[3,9,100,100,"no"]]),
        "Only employee 1 earns more than their team mean. A team of one cannot beat its own mean."
      )
    ),
    lesson("group-max", "MAX per Group and Aggregate Joins", "Essential", [43,46],
      "Return the rows behind a maximum and decide what to do with ties.",
      [
        "Compute the maximum for each group. Join the result back on both the group key and the maximum to retrieve matching rows.",
        table("Two parcels delivered on the latest day", "Step|Rows for that depot", [["MAX(day) by depot","One summary row"],["Match depot and latest day","Both parcels"],["Match the day alone","May include other depots"]]),
        "MIN works the same way for the first date. Ordinary equality cannot match a NULL maximum."
      ],
      example("Everything on the last dispatch day", "Return every parcel shipped on the most recent known date for its depot.",
        table("parcels", "depot|id|day", [[1,1,"2025-04-01"],[1,2,"2025-04-02"],[1,3,"2025-04-02"],[2,4,"2025-04-01"],[3,5,null]]),
        sql(`WITH latest AS (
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
    lesson("exists", "EXISTS, NOT EXISTS, and Three-Valued Logic", "Essential", [1032,104],
      "Test membership without multiplying the outer rows and reason about NULL safely.",
      [
        "A correlated EXISTS tests whether a match is present. SELECT 1 supplies a placeholder because the selected value is irrelevant.",
        table("Effect on one outer row", "Matches|EXISTS|NOT EXISTS", [[0,"False","True"],[1,"True","False"],[3,"True","False"]]),
        "Multiple matches still produce a single decision per outer row. A matching row with a NULL value still exists."
      ],
      example("Find workshops with no booking", "Workshops have IDs 1, 2, and 3. The booking list includes workshop 2 and one booking with a NULL workshop ID.",
        sql(`SELECT w.id
FROM workshops w
WHERE NOT EXISTS (
    SELECT 1 FROM bookings b WHERE b.workshop_id = w.id
)
ORDER BY w.id;`),
        table("Predicate evaluation before WHERE", "workshop_id|EXISTS|NOT EXISTS", [[1,false,true],[2,true,false],[3,false,true]]),
        "Workshops 1 and 3 survive. The NULL booking matches no workshop under ordinary equality."
      )
    ),
    lesson("membership", "IN, NOT IN, ANY, and ALL", "Standard", [1021],
      "Predict membership tests with NULLs and empty inputs.",
      [
        "IN checks for an equal value. ANY needs at least one true comparison. ALL needs every comparison to be true.",
        table("For a subquery q returning 2 and NULL", "Expression|Meaning|Result", [["3 IN (q)","3 = ANY (q)","Unknown"],["3 NOT IN (q)","3 <> ALL (q)","Unknown"],["3 > ANY (q)","3 > 2 is true","True"],["3 > ALL (q)","The second comparison is unknown","Unknown"]]),
        "For an empty set, ANY is false and ALL is true. WHERE keeps only true. Use NOT EXISTS for a missing match when the list may contain NULL."
      ],
      example("Blocked accounts", "Which account IDs survive when the block list includes a missing ID?",
        table("accounts", "id", [[1],[2],[3]]),
        table("blocked", "id", [[2],[null]]),
        sql(`SELECT a.id, a.id IN (SELECT id FROM blocked) AS listed,
       a.id NOT IN (SELECT id FROM blocked) AS via_not_in,
       NOT EXISTS (SELECT 1 FROM blocked b WHERE b.id = a.id) AS via_anti
FROM accounts a ORDER BY a.id;`),
        table("Result", "id|listed|via_not_in|via_anti", [[1,null,null,true],[2,true,false,false],[3,null,null,true]]),
        "For account 1, “1 <> 2 AND 1 <> NULL” is UNKNOWN. A WHERE clause using NOT IN would return no rows. The anti-join keeps 1 and 3."
      ),
      example("Compare with a list of thresholds", "For a score of 7, does it exceed any threshold? Does it exceed all of them?",
        table("limits", "threshold", [[4],[8]]),
        sql(`SELECT 7 > ANY (SELECT threshold FROM limits) AS above_any,
       7 > ALL (SELECT threshold FROM limits) AS above_all;`),
        table("Result", "above_any|above_all", [[true,false]])
      )
    ),
    lesson("division", "Relational Division with Double NOT EXISTS", "Standard", [2,35],
      "Translate “has every required item” into a test for a missing match.",
      [
        "To find people meeting every requirement, look for a requirement they missed. Keep people for whom that search returns nothing.",
        table("Required skills A and B", "Person|Has|Missing|Keep", [["Ada","A, B","None","Yes"],["Ben","A","B","No"]]),
        "The inner NOT EXISTS finds a missing skill. The outer NOT EXISTS rejects anyone with a missing skill. An empty list qualifies everyone."
      ],
      example("Release approval", "Which builds passed every mandatory check?",
        table("builds", "id", [[1],[2],[3]]),
        table("required", "code", [["A"],["B"]]),
        table("passes", "build|code", [[1,"A"],[1,"A"],[2,"B"],[2,"A"],[2,"C"]]),
        sql(`SELECT b.id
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
    lesson("sets", "UNION, INTERSECT, and EXCEPT", "Essential", [103,122],
      "Combine or compare result sets with the required duplicate semantics.",
      [
        "Combine query results by column position. Both queries need the same number of columns with compatible types.",
        table("Left A, A, B and right A, C", "Operation|Default|With ALL", [["UNION","A, B, C","A, A, A, B, C"],["INTERSECT","A","A"],["EXCEPT","B","A, B"]]),
        "Without ALL each output row is unique. ALL adds, takes the smaller count or subtracts occurrences down to zero, respectively."
      ],
      example("Compare expected and loaded quantities by row occurrence", "Each repeated (sku, location) row represents an item. Find the occurrences still missing after the import.",
        table("Intermediate occurrence counts", "sku|location|manifest|loaded|missing", [["A",null,3,1,2],["B","X",1,1,0],["C","Y",0,1,0]]),
        sql(`SELECT sku, location FROM manifest
EXCEPT ALL
SELECT sku, location FROM loaded
ORDER BY sku, location NULLS LAST;`),
        "The output contains two copies of (A, NULL). Plain EXCEPT produces no rows on this input because every distinct manifest pair already appears in loaded. Reverse the comparison to see extra loaded rows."
      ),
      example("Set membership versus multiplicity", "For the key A, compare the number of copies emitted by each operation.",
        table("a", "k", [["A"],["A"],["A"]]),
        table("b", "k", [["A"],["A"]]),
        sql(`SELECT (SELECT COUNT(*) FROM (TABLE a UNION TABLE b) u) AS combined,
       (SELECT COUNT(*) FROM (TABLE a UNION ALL TABLE b) u) AS appended,
       (SELECT COUNT(*) FROM (TABLE a INTERSECT ALL TABLE b) i) AS shared,
       (SELECT COUNT(*) FROM (TABLE a EXCEPT ALL TABLE b) e) AS surplus;`),
        table("Result", "combined|appended|shared|surplus", [[1,5,2,1]]),
        "TABLE a is PostgreSQL shorthand for SELECT * FROM a. UNION collapses all five copies. INTERSECT ALL pairs two copies, leaving one unmatched occurrence on the left."
      )
    )
  ]),
  chapter("windows", "Window Functions", "Rank tied rows, compare events, and calculate running totals, moving averages and shares.", [
    lesson("top-n", "ROW_NUMBER, RANK, and DENSE_RANK", "Essential", [33,78,28],
      "Compare how the three ranking functions handle ties and choose the right one for a requirement.",
      [
        "A window function calculates a value without collapsing rows. OVER defines its window. The ordering inside OVER determines rank.",
        table("Reading a window", "Clause|Effect", [["PARTITION BY department_id","Restart the ranking in each department."],["ORDER BY salary DESC","Equal salaries tie."],["ORDER BY salary DESC, employee_id","The unique ID gives each person a fixed position."]]),
        table("How the ranking functions handle salaries 120, 120, 110, 110, 100, 90", "function|tie rule|values in order", [["ROW_NUMBER()","Give every row its own position","1, 2, 3, 4, 5, 6"],["RANK()","Share a position and leave gaps","1, 1, 3, 3, 5, 6"],["DENSE_RANK()","Share a position and advance by one for each distinct salary","1, 1, 2, 2, 3, 4"]]),
        "Windows run after WHERE, grouping and HAVING. To filter a rank, compute it in a CTE and use WHERE in the next SELECT.",
        table("Logical order for a grouped window query", "Stage|What it does", [[1,"FROM and JOIN match input rows."],[2,"WHERE filters rows."],[3,"GROUP BY and aggregates summarize each group."],[4,"HAVING filters groups."],[5,"Window functions calculate across the remaining rows."],[6,"SELECT chooses outputs. DISTINCT removes duplicate outputs."],[7,"ORDER BY sorts. LIMIT restricts the result."]])
      ],
      example("Top N per group", "A hiring manager asks for the top three salaries in each department. Clarify whether they want up to three employees, third place including ties, or the top three distinct pay bands.",
        table("employees", "department_id|employee_id|salary", [[10,11,120],[10,12,120],[10,13,110],[10,14,110],[10,15,100],[10,16,90],[20,21,115],[20,22,105]]),
        sql(`SELECT department_id, employee_id, salary,
       ROW_NUMBER() OVER (
           PARTITION BY department_id ORDER BY salary DESC, employee_id
       ) AS row_no,
       RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place,
       DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
FROM employees
ORDER BY department_id, salary DESC, employee_id;`),
        table("Intermediate result before the top-three filter", "department_id|employee_id|salary|row_no|place|band", [[10,11,120,1,1,1],[10,12,120,2,1,1],[10,13,110,3,3,2],[10,14,110,4,3,2],[10,15,100,5,5,3],[10,16,90,6,6,4],[20,21,115,1,1,1],[20,22,105,2,2,2]]),
        "Department 10 returns 3, 4, or 5 employees depending on which column is filtered. Department 20 has only two employees, so every interpretation includes both."
      ),
      example("ROW_NUMBER for up to three employees", "Return the three highest-paid employees per department. If salary ties at the cutoff, prefer the smaller employee ID.",
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           ROW_NUMBER() OVER (
               PARTITION BY department_id ORDER BY salary DESC, employee_id
           ) AS row_no
    FROM employees
)
SELECT department_id, employee_id, salary
FROM ranked WHERE row_no <= 3
ORDER BY department_id, salary DESC, employee_id;`),
        table("Employees returned", "department_id|employee_id|salary", [[10,11,120],[10,12,120],[10,13,110],[20,21,115],[20,22,105]]),
        "Employees 13 and 14 have the same salary. Employee 13 has the smaller ID and occupies the last available position."
      ),
      example("RANK for third place, including ties", "Return everyone whose competition rank is at most three in their department.",
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place
    FROM employees
)
SELECT department_id, employee_id, salary, place
FROM ranked WHERE place <= 3
ORDER BY department_id, place, employee_id;`),
        table("Competition ranks returned", "department_id|employee_id|salary|place", [[10,11,120,1],[10,12,120,1],[10,13,110,3],[10,14,110,3],[20,21,115,1],[20,22,105,2]]),
        "Two people share first place in department 10, so second place is skipped. Both people at 110 share third place."
      ),
      example("DENSE_RANK for the top three distinct pay bands", "Return everyone whose pay belongs to one of the three highest distinct salaries in their department.",
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
    FROM employees
)
SELECT department_id, employee_id, salary, band
FROM ranked WHERE band <= 3
ORDER BY department_id, band, employee_id;`),
        table("Pay bands returned", "department_id|employee_id|salary|band", [[10,11,120,1],[10,12,120,1],[10,13,110,2],[10,14,110,2],[10,15,100,3],[20,21,115,1],[20,22,105,2]]),
        "The third distinct salary in department 10 is 100. For only the third distinct band, change the filter to band = 3. Department 20 has no third band."
      )
    ),
    lesson("first-latest", "Window Partitioning, Tie-Breakers, and DISTINCT ON", "Essential", [123,23],
      "Design a deterministic ordering inside each entity and select one row or all tied rows.",
      [
        "Sort within each entity. Resolve timestamp ties with a stable ID if exactly one row must survive.",
        table("Events at 09:00, 10:00 and 10:00", "Goal|Rule|Rows kept", [["One latest","ROW_NUMBER by time DESC, id DESC = 1",1],["All latest","RANK by time DESC = 1",2],["Third event","ROW_NUMBER by time ASC, id ASC = 3",1]]),
        "PostgreSQL DISTINCT ON (account_id) keeps the first row per account. Begin ORDER BY with account_id and then list the tie-breakers."
      ],
      example("Keep the latest imported event per account", "For equal timestamps, prefer the greatest event ID.",
        table("Ranked candidates for account 7", "event_id|event_at|latest rank|earliest rank", [[12,"10:00",3,1],[15,"11:00",2,2],[19,"11:00",1,3]]),
        sql(`SELECT DISTINCT ON (account_id)
       account_id, event_id, event_at
FROM events
ORDER BY account_id, event_at DESC, event_id DESC;`),
        table("Result", "account_id|event_id|event_at", [[7,19,"11:00"]]),
        "This query keeps event 19 for account 7. To keep exactly the third event instead, number the rows with ascending timestamp and ascending ID, then filter row number 3 in an outer query."
      )
    ),
    lesson("lag", "LAG and LEAD", "Essential", [1022,62],
      "Read adjacent observations and check whether the adjacent row belongs to the required period.",
      [
        "LAG looks back and LEAD looks ahead in the window order. Each moves one row by default.",
        table("At 20 in the ordered series 10, 20, 50", "Expression|Reads|Result", [["LAG(x)","Previous row",10],["LEAD(x)","Next row",50],["LAG(x, 2)","Two rows back",null],["LEAD(x, 2, 0)","Fallback if no such row",0]]),
        "A missing month has no row. Check the adjacent date before reporting calendar growth."
      ],
      example("Compare March to February and April to March", "Compute growth only when the immediately preceding calendar month exists.",
        sql(`WITH adjacent AS (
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
        table("Intermediate LAG output and a validated comparison", "month|revenue|previous recorded month|growth", [["January",80,null,null],["March",100,"January",null],["April",110,"March",0.1]]),
        "March has no February comparison. April can compare with March. To label the following recorded month, use LEAD(month_start) with the same ordering."
      ),
      example("The next recorded state", "For each observation show what follows it, even if the next value is missing.",
        table("changes", "id|status", [[1,"new"],[2,null],[3,"closed"]]),
        sql(`SELECT id, status, LEAD(status, 1, 'end') OVER (ORDER BY id) AS next_state
FROM changes ORDER BY id;`),
        table("Result", "id|status|next_state", [[1,"new",null],[2,null,"closed"],[3,"closed","end"]]),
        "The default argument applies only when there is no next row. Row 1 has a next row whose status is NULL. Filtering out missing statuses before computing LEAD would change its neighbor."
      )
    ),
    lesson("frames", "Window Frames with ROWS, RANGE, and GROUPS", "Essential", [1023,117],
      "Choose whether a frame counts rows, ordering values, or peer groups.",
      [
        "A partition is the whole group. A frame picks the rows contributing to the current calculation. Peers have equal window ordering keys.",
        table("From one preceding unit through the current row", "Mode|Unit|At the first Jan 4 entry", [["ROWS","One physical row in sort order","Jan 1 and the first Jan 4 row"],["RANGE","A distance of one day","All entries from Jan 3 through Jan 4"],["GROUPS","One distinct date group","Jan 1 and both Jan 4 entries"]]),
        "CURRENT ROW includes peers for RANGE and GROUPS. With ORDER BY, the default frame runs from the partition start through the last current peer."
      ],
      example("Compare a previous row with a previous calendar day", "Compare three frames including the previous event, the previous calendar day or the previous observed date group.",
        sql(`SELECT entry_id, credit_day, credits,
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
        table("Frame results for one account", "entry_id|day|credits|by_row|by_day|by_group", [[1,"Jan 1",10,10,10,10],[2,"Jan 4",20,30,25,35],[3,"Jan 4",5,25,25,35]]),
        "For entry 2 the three sums are 10 + 20, 20 + 5 and 10 + 20 + 5. The choice of frame changes the answer."
      )
    ),
    lesson("running-total", "Running Total with SUM OVER", "Essential", [85,91],
      "Accumulate transactions in order and reset the balance at the right boundary.",
      [
        "SUM with OVER keeps a balance on each row. ROWS UNBOUNDED PRECEDING adds every row from the start of the partition through the current row.",
        table("One account, ordered by day and ID", "Movement|Included amounts|Running total", [[40,"40",40],[20,"40 + 20",60],[-5,"40 + 20 − 5",55]]),
        "Add the month to PARTITION BY to reset monthly. For one balance per day, group movements by day before computing the window."
      ],
      example("Month-to-date cash flow", "Show each entry and the net amount posted to that account so far this month.",
        table("ledger", "acct|day|id|amount", [[7,"2025-01-30",1,40],[7,"2025-01-31",2,20],[7,"2025-01-31",3,-5],[7,"2025-02-01",4,9],[8,"2025-02-01",5,12]]),
        sql(`SELECT acct, day, id, amount,
       SUM(amount) OVER (
         PARTITION BY acct, DATE_TRUNC('month', day)
         ORDER BY day, id
         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS mtd
FROM ledger
ORDER BY acct, day, id;`),
        table("Frames for account 7", "id|entries in frame|calculation", [[1,"1","40"],[2,"1, 2","40 + 20"],[3,"1, 2, 3","40 + 20 − 5"],[4,"4","9"]]),
        table("Result", "acct|day|id|amount|mtd", [[7,"2025-01-30",1,40,40],[7,"2025-01-31",2,20,60],[7,"2025-01-31",3,-5,55],[7,"2025-02-01",4,9,9],[8,"2025-02-01",5,12,12]]),
        "January 31 ends at 55. To show only that day, filter in an outer query after the window has included the opening 40."
      )
    ),
    lesson("moving-average", "Moving Average with AVG OVER", "Essential", [26,134],
      "Compare the last three observations with the last three calendar days.",
      [
        "AVG over a sliding frame drops older values as new ones arrive. It averages only the known values in that frame.",
        table("Readings of 10 on April 1, 20 on April 2 and 30 on April 5", "Window at April 5|Included values|Average", [["ROWS, two preceding","10, 20, 30",20],["RANGE, two days preceding","30",30],["Three calendar days with missing days filled as zero","0, 0, 30",10]]),
        "WINDOW obs AS (...) names a window. Reuse it with OVER obs. To require three known readings, check COUNT(value) over that same frame."
      ],
      example("Three readings or three days?", "For one sensor with one reading per observed day, calculate both averages. Use available data at the beginning.",
        table("readings", "day|value", [["2025-04-01",10],["2025-04-02",20],["2025-04-05",30],["2025-04-06",40]]),
        sql(`SELECT day, value,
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
        "April 3 and 4 have no observations. A calendar range limits the dates included but does not create missing rows."
      )
    ),
    lesson("value-functions", "FIRST_VALUE, LAST_VALUE, and NTH_VALUE", "Standard", [1034,125],
      "Read a position within a frame while retaining each event.",
      [
        "These functions read positions within the current frame. For a final state on every row, end the frame at UNBOUNDED FOLLOWING.",
        table("Full frame ordered as new, open, closed", "Expression|Position|Result", [["FIRST_VALUE(state)","First","new"],["NTH_VALUE(state, 2)","Second, counting from 1","open"],["LAST_VALUE(state)","Last","closed"]]),
        "A position outside the frame returns NULL. With the default ordered frame LAST_VALUE stops at the last current peer."
      ],
      example("Opening and closing states", "Attach the first, second and final state to every ticket update. Sequence numbers are unique within a ticket.",
        table("updates", "ticket|seq|state", [[1,1,"new"],[1,2,"open"],[1,3,"closed"],[2,1,"new"]]),
        sql(`SELECT ticket, seq,
       LAST_VALUE(state) OVER (PARTITION BY ticket ORDER BY seq) AS so_far,
       FIRST_VALUE(state) OVER w AS first_state,
       NTH_VALUE(state, 2) OVER w AS second_state,
       LAST_VALUE(state) OVER w AS final_state
FROM updates
WINDOW w AS (PARTITION BY ticket ORDER BY seq
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
ORDER BY ticket, seq;`),
        table("Result", "ticket|seq|so_far|first_state|second_state|final_state", [[1,1,"new","new","open","closed"],[1,2,"open","new","open","closed"],[1,3,"closed","new","open","closed"],[2,1,"new","new",null,"new"]]),
        "The first row already shows closed as the final state. Ticket 2 has no second row, so its second state is NULL."
      )
    ),
    lesson("window-share", "Partition Totals and Share of Total", "Standard", [126],
      "Calculate a percentage of a group without joining a separate totals table.",
      [
        "Omit ORDER BY inside OVER to use the whole partition as the denominator. OVER () uses the whole input.",
        table("Two products in one region", "Product|Units|Region total|Share", [["A",30,50,"60%"],["B",20,50,"40%"]]),
        "In a grouped query SUM(units) gives a product total. SUM(SUM(units)) OVER (...) adds those product totals across the window."
      ],
      example("Share of units by product", "Show each product’s share of all units in its store. Keep stores with zero recorded units.",
        table("sales", "store|sku|qty", [[1,"A",2],[1,"A",1],[1,"B",7],[2,"C",0]]),
        sql(`SELECT store, sku, SUM(qty) AS units,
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
    lesson("quantiles", "NTILE, PERCENT_RANK, and CUME_DIST", "Optional", [127,1041],
      "Choose between balanced row buckets and percentile positions that respect ties.",
      [
        "NTILE balances row counts. PERCENT_RANK and CUME_DIST describe a value relative to all rows in its partition.",
        table("Ordered values 10, 20, 20, 40", "Function|Calculation|Result in order", [["NTILE(2)","Two batches, larger batches first if uneven","1, 1, 2, 2"],["PERCENT_RANK()","(rank − 1) / (rows − 1)","0, ⅓, ⅓, 1"],["CUME_DIST()","Rows through the last peer / rows","¼, ¾, ¾, 1"]]),
        "For a single row, PERCENT_RANK is 0 and CUME_DIST is 1. Use a tie-breaker for stable batches. Keep ties intact for percentile positions."
      ],
      example("Split a queue into two batches", "Balance worker loads and show how ties affect percentile positions.",
        table("jobs", "id|cost", [[1,10],[2,20],[3,20],[4,40]]),
        sql(`SELECT id, cost, NTILE(2) OVER (ORDER BY cost, id) AS batch,
       ROUND((PERCENT_RANK() OVER w)::numeric, 2) AS pct_rank,
       CUME_DIST() OVER w AS cumulative
FROM jobs
WINDOW w AS (ORDER BY cost)
ORDER BY cost, id;`),
        table("Result", "id|cost|batch|pct_rank|cumulative", [[1,10,1,0,0.25],[2,20,1,0.33,0.75],[3,20,2,0.33,0.75],[4,40,2,1,1]]),
        "The two jobs costing 20 split across batches. Both rank second, and three of four jobs cost at most 20. Adding id to w would break the tie and change both percentile calculations."
      )
    ),
    lesson("frequencies", "Cumulative Frequencies and Median Positions", "Standard", [52,57],
      "Find the middle observation without expanding a histogram.",
      [
        "Each frequency is a positive integer. A running sum gives the last position covered by a value. Subtract its frequency and add one for the first position.",
        table("Middle positions using integer division", "n|(n + 1) / 2|(n + 2) / 2", [[5,3,3],[6,3,4]]),
        "Find the values covering these positions and average them. A percentile over the distinct values alone would ignore their frequencies."
      ],
      example("Find the median wait from counts", "A wait of 2 days occurred twice, 5 days occurred three times, and 12 days occurred once.",
        sql(`WITH ends AS (
    SELECT wait, frequency,
           SUM(frequency) OVER (ORDER BY wait ROWS UNBOUNDED PRECEDING) AS last_pos
    FROM wait_histogram
)
SELECT wait, frequency, last_pos - frequency + 1 AS first_pos, last_pos
FROM ends ORDER BY wait;`),
        table("Position ranges after cumulative sum", "wait|frequency|first_pos|last_pos", [[2,2,1,2],[5,3,3,5],[12,1,6,6]]),
        "Positions 3 and 4 both contain 5. The median is 5."
      )
    )
  ]),
  chapter("sequences", "Sequences, CTEs, and Recursion", "Find runs of dates, identify sessions, and build queries in stages.", [
    lesson("cte", "Chaining CTEs for Aggregation and Ranking", "Essential", [27],
      "Name intermediate result sets and control the grain of each step.",
      [
        "Separate transformations when the meaning of one row changes. Later CTEs can read earlier ones within the same statement.",
        table("One WITH clause, two named results", "Stage|One row per|Operation", [["Source","Ticket","Filter eligible sales"],["First CTE","Workshop","Add sales"],["Second CTE","Workshop","Rank the totals"],["Outer query","Qualifying workshop","Keep top ranks"]]),
        "A CTE names a result. The planner may inline it or materialize it, so check the plan before assuming it saves work."
      ],
      example("Rank workshops after aggregating ticket sales", "Find the two highest-revenue workshops in each track, resolving ties by the lower workshop ID.",
        sql(`WITH workshop_totals AS (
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
        table("Output of ranked for one track", "track_id|workshop_id|total|rn", [[1,7,110,1],[1,9,80,2],[1,8,55,3]]),
        "The first CTE produces one row per track and workshop. The second preserves that grain and adds a rank. The final filter keeps workshops 7 and 9. Ranking the original sales would compare individual ticket rows."
      )
    ),
    lesson("streaks", "Date Arithmetic and Gaps and Islands", "Essential", [41,55],
      "Turn consecutive dates into a shared grouping key.",
      [
        "Remove repeated dates per person first. Consecutive days and their row numbers both rise by one, so their difference stays constant.",
        table("One member in June", "Day|Position|Day minus position", [[5,1,4],[6,2,4],[9,3,6]]),
        "Cast the row number to int for date subtraction. For weeks, use DATE_TRUNC('week', day)::date for Monday and subtract seven days per position."
      ],
      example("Group a member’s consecutive visits", "Identify the start, end, and length of each visiting streak.",
        sql(`WITH days AS (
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
        table("One member after numbering distinct dates", "visited_day|row number|island", [["2025-06-01",1,"2025-05-31"],["2025-06-02",2,"2025-05-31"],["2025-06-04",3,"2025-06-01"],["2025-06-05",4,"2025-06-01"]]),
        "The output has two streaks of two days each. To work with consecutive months, use a numeric calendar key such as year × 12 + month before subtracting the row number."
      )
    ),
    lesson("sessions", "Sessionization with LAG and Cumulative SUM", "Essential", [116],
      "Assign a group number whenever an event meets the session reset condition.",
      [
        "Compare each event with the previous event for the same user. Mark each new session with 1 and take a running sum.",
        table("Start a session after more than 30 minutes", "Time|Gap|Start flag|Session", [["09:00","First",1,1],["09:30","30 min",0,1],["10:01","31 min",1,2]]),
        "Use identical ordering for both windows. A unique event ID resolves simultaneous events."
      ],
      example("Number sessions with a 30-minute threshold", "Start a new session on the first event or when a gap is strictly greater than 30 minutes.",
        sql(`WITH previous AS (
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
        table("One user after LAG, flagging, and window SUM", "event_at|prev_at|starts_session|session_no", [["09:00",null,1,1],["09:30","09:00",0,1],["10:01","09:30",1,2],["10:01","10:01",0,2]]),
        "Group by user_id and session_no to compute session start, end, and event count. The first two events are in the same session because the gap is exactly 30 minutes."
      )
    ),
    lesson("fill", "Forward Fill with COUNT and MAX", "Standard", [30],
      "Carry the most recent known value through a run of missing observations.",
      [
        "COUNT(value) increases only at a known value. Each new count starts a group containing one known value and any following gaps.",
        table("Forward fill in time order", "Input|Running count|MAX within count group", [[null,0,null],[8,1,8],[null,1,8],[3,2,3],[null,2,3]]),
        "Group by entity and running count. A running MAX over the entire entity would incorrectly retain 8 after the value falls to 3."
      ],
      example("Recover a changing setting", "Fill missing levels from earlier observations of the same device. Leave leading gaps empty.",
        table("settings", "device|seq|level", [[1,1,null],[1,2,9],[1,3,null],[1,4,4],[1,5,null],[2,1,null]]),
        sql(`WITH runs AS (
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
    lesson("interval-islands", "Interval Merging and Running MAX", "Standard", [129],
      "Combine overlapping intervals even when a short interval sits inside a long one.",
      [
        "Sort by start and compare each interval with the greatest end reached by any earlier row. Exclude the current row with 1 PRECEDING.",
        table("When touching spans merge", "Span|Prior maximum end|New group?", [["1–8",null,"Yes"],["2–3",8,"No"],["6–9",8,"No"],["10–12",9,"Yes"]]),
        "Use start > prior_end to merge touching spans. Use >= to keep touching spans separate. Sum the flags to label groups."
      ],
      example("Merge service coverage", "Combine overlapping or touching ranges on a single timeline. Each ID is unique.",
        table("spans", "id|lo|hi", [[1,1,8],[2,2,3],[3,6,9],[4,9,10],[5,12,14]]),
        sql(`WITH prior AS (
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
    lesson("recursive", "Recursive CTEs, Anchors, and Termination", "Optional", [113],
      "Define a starting row, a recursive step, and the condition that ends a traversal.",
      [
        "WITH RECURSIVE lets a query refer to the previous round of its own output. UNION ALL keeps all rows generated at each step.",
        table("Walk down a reporting tree", "Stage|Action|Employees", [["Anchor","Start with the manager",10],["First step","Find direct reports","20, 30"],["Next step","Find their reports",40],["Stop","No new reports","None"]]),
        "This assumes an acyclic tree. For graphs with cycles, track visited nodes along each path or enforce a depth bound."
      ],
      example("Walk an employee hierarchy", "Return every report below manager 10 and the number of reporting links from that manager.",
        sql(`WITH RECURSIVE team(employee_id, depth) AS (
    SELECT employee_id, 0 FROM employees WHERE employee_id = 10
    UNION ALL
    SELECT e.employee_id, t.depth + 1
    FROM employees e JOIN team t ON e.manager_id = t.employee_id
)
SELECT employee_id, depth FROM team WHERE depth > 0
ORDER BY depth, employee_id;`),
        table("Rows produced by iteration", "iteration|employee_id|manager_id|depth", [[0,10,null,0],[1,20,10,1],[1,30,10,1],[2,40,20,2]]),
        "The output includes 20 and 30 at depth 1 and 40 at depth 2. Manager 10 is an anchor used to start traversal. An acyclic employee tree terminates at employees who have no reports."
      )
    )
  ]),
  chapter("performance", "Query Rewrites, Execution Plans, and Partitioning", "Preserve query results, then evaluate the execution plan.", [
    lesson("rewrites", "Indexable Predicates and Query Equivalence", "Standard", [1027],
      "Rewrite predicates to support available access paths while preserving the same rows.",
      [
        "A B-tree index orders keys. An equality or range on the indexed column can narrow a scan. Applying a function to each key may require a matching expression index.",
        table("March in local timestamp data", "Predicate|Last day at noon|April 1 midnight", [["day <= March 31 midnight","Missed","Excluded"],["day >= March 1 and day < April 1","Included","Excluded"]]),
        "Check identical boundaries and time zones before comparing plans. A broad range may still favor a full scan."
      ],
      example("Rewrite a monthly timestamp filter", "Filter the March 2025 rows from an occurred_at timestamp column with a plain B-tree index.",
        sql(`-- Original query
SELECT event_id FROM events
WHERE DATE_TRUNC('month', occurred_at) = TIMESTAMP '2025-03-01';

-- Range query
SELECT event_id FROM events
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01';`),
        table("Both predicates on timestamp without time zone", "occurred_at|original|range", [["2025-02-28 23:59:59.999","excluded","excluded"],["2025-03-01 00:00","included","included"],["2025-03-31 23:59:59.999","included","included"],["2025-04-01 00:00","excluded","excluded"]]),
        "Both queries use local timestamps. With a matching time index the range can provide scan bounds."
      )
    ),
    lesson("plans", "EXPLAIN, Scan Types, and Multicolumn Indexes", "Essential", [],
      "Read estimates, actual rows, loops, and buffer usage before choosing an index.",
      [
        "EXPLAIN shows estimates. EXPLAIN ANALYZE executes the query and reports actual work. BUFFERS distinguishes cached blocks from blocks read.",
        table("Reading a plan", "Field or node|Meaning", [["Seq Scan","Read the table and test rows."],["Index Scan","Find keys in the index and visit table rows."],["Index Only Scan","Use indexed data, checking the table if visibility requires it."],["Bitmap Heap Scan","Visit table pages identified by a bitmap."],["Actual rows × loops","Approximate total rows emitted by this node."],["Nested Loop","Run an inner lookup for each outer row."]]),
        "An index on (device_id, occurred_at) orders time within each device. An equality on device followed by a time range can bound each lookup."
      ],
      example("Investigate repeated joins on an event report", "A report with a region filter and a time range is slower than expected. Inspect the plan before changing indexes.",
        sql(`EXPLAIN (ANALYZE, BUFFERS)
SELECT e.event_id, d.region
FROM events e JOIN devices d USING (device_id)
WHERE d.region = 'East' AND e.occurred_at >= TIMESTAMP '2025-04-01';`),
        table("Illustrative plan excerpt", "plan node|estimated rows|actual rows per loop|loops", [["Seq Scan on events",500,120000,1],["Index Scan on devices",1,1,120000],["Nested Loop",500,120000,1]]),
        "The event scan produces 240 times the estimate. The inner lookup runs 120,000 times. Check statistics and the selectivity of both filters."
      )
    ),
    lesson("partitions", "Partition Pruning and Planner Statistics", "Standard", [119],
      "Distinguish skipping partitions from finding rows within one partition.",
      [
        "Date partitions store disjoint ranges. A compatible filter lets the planner or executor skip ranges that cannot match.",
        table("Query from March 1 inclusive to April 1 exclusive", "Partition|Action", [["February","Skip"],["March","Choose a scan within this partition"],["April","Skip"]]),
        "Partition bounds determine what can be skipped. Statistics help estimate the rows remaining. ANALYZE refreshes those statistics."
      ],
      example("Read only the March event partition", "Events are range-partitioned by occurred_at with monthly, half-open bounds.",
        sql(`EXPLAIN
SELECT COUNT(*) FROM device_events
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01';`),
        table("Partitions that can satisfy the filter", "partition|bounds|candidate", [["February","[Feb 1, Mar 1)","no"],["March","[Mar 1, Apr 1)","yes"],["April","[Apr 1, May 1)","no"]]),
        "A sequential scan of March alone is consistent with successful pruning. A query returning the right rows does not prove which partitions ran."
      )
    ),
    lesson("keyset", "Keyset Pagination and Composite Ordering", "Standard", [120],
      "Resume from the last returned row when sort directions differ.",
      [
        "A cursor records the complete last sort key. For non-null keys, compare the first column, then break ties with the next column.",
        table("After priority 5 and ID 13, ordered by priority DESC and ID ASC", "Candidate|Next page?|Reason", [["5, 12","No","Earlier ID"],["5, 14","Yes","Later ID"],["4, 1","Yes","Lower priority"]]),
        "OFFSET skips a number of rows. A cursor can seek directly with a matching index. Changing sort keys can move rows across pages."
      ],
      example("Continue a priority queue", "The first page ended at priority 5 and ID 13. Return the next two tickets.",
        table("tickets", "id|priority", [[10,5],[13,5],[20,5],[2,4],[21,3]]),
        sql(`SELECT id, priority FROM tickets
WHERE priority < 5 OR (priority = 5 AND id > 13)
ORDER BY priority DESC, id ASC LIMIT 2;`),
        table("Result", "id|priority", [[20,5],[2,4]]),
        "Use < for the descending priority and > for the ascending ID. The saved row itself is excluded."
      )
    ),
    lesson("join-plans", "Nested Loop, Hash Join, and Merge Join", "Standard", [],
      "Read how a join runs and distinguish extra work from extra result rows.",
      [
        "The same logical join can use different physical algorithms. Compare input sizes, ordering and repeated work.",
        table("Reading join nodes", "Node|How it finds matches|Useful when", [["Nested Loop","Search inner input for each outer row","Few outer rows and cheap lookups"],["Hash Join","Build a hash table and probe equal keys","Large unsorted inputs with equality keys"],["Merge Join","Advance through two sorted inputs","Both sides already have compatible ordering"]]),
        "Duplicates still produce every matching pair. Look for repeated probes, a hash split into many batches or a sort that spills to disk."
      ],
      example("Read a hash join", "Which relation supplies the hash table?",
        sql(`EXPLAIN SELECT i.ord, p.amount
FROM items i JOIN payments p USING (ord);`),
        table("Illustrative plan, from the root down", "Node|Input", [["Hash Join","i.ord = p.ord"],["  Seq Scan","items i"],["  Hash","Build from the node below"],["    Seq Scan","payments p"]]),
        "The Hash node builds from payments. The join probes it with items."
      ),
      example("Predict the join size before tuning", "How many joined rows does each key contribute? Compare that prediction with the join node in an execution plan.",
        table("items", "ord|line", [[1,1],[1,2],[2,1]]),
        table("payments", "ord|pay", [[1,7],[1,8],[1,9],[2,10]]),
        sql(`SELECT ord, COUNT(*) AS joined_rows
FROM items JOIN payments USING (ord)
GROUP BY ord ORDER BY ord;`),
        table("Result", "ord|joined_rows", [[1,6],[2,1]]),
        "The join produces seven rows before aggregation. Order 1 contributes 2 × 3. Switching algorithms cannot remove the six combinations. If the report needs one total per order, aggregate each input first."
      )
    )
  ]),
  chapter("analytics", "Retention, Funnels, Cohorts, and Rolling Metrics", "Define the population, time windows, and reporting dates before writing SQL.", [
    lesson("cohorts", "GENERATE_SERIES, Calendar Spines, and Zero Filling", "Essential", [1040,121],
      "Build a complete calendar before calculating row-based calendar metrics.",
      [
        "GENERATE_SERIES(start, stop, step) produces one row per step and includes the stop if reached exactly. Use those rows as the left side of a join.",
        table("Build the calendar first", "Expression|Generated rows", [["GENERATE_SERIES(1, 5, 2)","1, 3, 5"],["GENERATE_SERIES(DATE '2025-03-01', DATE '2025-03-03', INTERVAL '1 day')","March 1, 2 and 3 at midnight"]]),
        "Cast each result to date. For one row per store and day, cross join stores with the calendar. Fill missing amounts with zero only when absence means no sales."
      ],
      example("Compute a three-day rolling sum with missing dates", "Record zero revenue on dates with no receipts. Use a calendar that starts early enough to cover the reporting window.",
        sql(`WITH calendar AS (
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
        table("After joining the daily totals and applying the frame", "day|observed receipts|revenue|3-day sum", [["Mar 1",1,10,10],["Mar 2",0,0,10],["Mar 3",2,7,17],["Mar 4",1,2,9]]),
        "Here the observation period begins on March 1, so early rows use the available dates. For a reporting slice of a longer history, calculate the window before filtering the output dates."
      )
    ),
    lesson("growth", "Period Joins for MoM and YoY Growth", "Essential", [50,88],
      "Match the exact comparison period even when a series skips months.",
      [
        "Match each period to its exact previous month or year. A left join preserves observations that have no comparable period.",
        table("Growth = (current − previous) / previous", "Current|Previous|Growth", [[120,100,"20%"],[120,0,null],[120,null,null]]),
        "Use period starts to avoid month-end shifts. LAG can skip a missing month, so verify its date or join by the exact period."
      ],
      example("Annual growth on sparse history", "Report both comparison values and percentage growth for April 2025 at each shop.",
        table("monthly", "shop|month|amount", [[1,"2024-04-01",80],[1,"2025-02-01",60],[1,"2025-04-01",100],[2,"2025-03-01",0],[2,"2025-04-01",40]]),
        sql(`SELECT c.shop, m.amount AS prev_month, y.amount AS prev_year,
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
    lesson("active", "Daily and Rolling Distinct Users", "Standard", [130],
      "Count each person once across overlapping days without adding daily unique counts.",
      [
        "A rolling distinct count measures people across a time range. One person may occur on several days.",
        table("A two-day audience", "Day|Readers|Daily count|Two-day count", [["Mon","A, B",2,2],["Tue","B, C",2,3]]),
        "Join each reporting day to activity in its window and count distinct user IDs. Include six earlier days for a seven-day window."
      ],
      example("Two-day active audience", "Report daily and trailing two-day users for each report date, including the current day.",
        table("calendar", "day", [["2025-05-02"],["2025-05-03"]]),
        table("visits", "uid|visited", [[1,"2025-05-01"],[1,"2025-05-02"],[1,"2025-05-02"],[2,"2025-05-02"]]),
        sql(`WITH daily AS (SELECT DISTINCT uid, visited FROM visits)
SELECT c.day, COUNT(DISTINCT uid) FILTER (WHERE visited = c.day) AS dau,
       COUNT(DISTINCT uid) AS two_day_users
FROM calendar c LEFT JOIN daily d ON d.visited BETWEEN c.day - 1 AND c.day
GROUP BY c.day ORDER BY c.day;`),
        table("Result", "day|dau|two_day_users", [["2025-05-02",2,2],["2025-05-03",0,2]]),
        "May 1 and 2 have daily counts 1 and 2. Their union contains only users 1 and 2. May 3 has no new visits but both users remain in its lookback window."
      )
    ),
    lesson("cohort-age", "Calendar Cohorts and Month Offsets", "Standard", [1024],
      "Align customers by time since signup, even across a year boundary.",
      [
        "A cohort groups people by a shared starting period. Month age counts calendar boundaries crossed since signup.",
        table("Month age = 12 × year difference + month difference", "Signup|Activity|Age", [["Dec 2025","Dec 2025",0],["Dec 2025","Jan 2026",1],["Dec 2025","Dec 2026",12]]),
        "Truncate dates to month starts. Exclude earlier activity and count each user once at each age."
      ],
      example("December signups in January", "Count active members per observed cohort month. Ignore activity before signup.",
        table("members", "id|joined", [[1,"2024-12-31"],[2,"2024-12-04"]]),
        table("activity", "id|day", [[1,"2025-01-01"],[1,"2025-01-05"],[2,"2024-12-20"],[2,"2025-01-03"]]),
        sql(`WITH ages AS (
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
    lesson("retention", "Cohort Eligibility and Retention Windows", "Essential", [102],
      "Choose the population, return event, observation window, and counting unit.",
      [
        "Day 7 retention counts people active exactly seven days after signup. Include only cohorts whose return day has been observed.",
        table("Complete data through June 9", "Signup|Target day|Eligible?", [["June 1","June 8","Yes"],["June 2","June 9","Yes"],["June 3","June 10","No"]]),
        "Count a person once even if they return repeatedly. For several horizons sharing a denominator, require enough history for the longest one."
      ],
      example("Compute mature Day-7 retention", "Activity is complete through June 9. For each cohort with seven elapsed calendar days, count members who used the product on Day 7.",
        sql(`WITH eligible AS (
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
        table("Intermediate flags at member grain", "user_id|signup_day|days with activity|returned_d7", [[1,"Jun 1","0, 7, 7, 9",true],[2,"Jun 1","0, 6",false],[3,"Jun 2","7",true]]),
        "The June 1 rate is 1/2 and the June 2 rate is 1/1. Repeated activity on Day 7 leaves the flag unchanged. June 3 signups are still ineligible."
      )
    ),
    lesson("funnel", "Ordered Event Matching and LATERAL Joins", "Standard", [101],
      "Match each funnel step relative to the preceding qualifying event.",
      [
        "LATERAL lets a subquery in FROM use columns from the row on its left. LEFT JOIN LATERAL ... ON TRUE preserves that row when no result matches.",
        table("First qualifying event at each step", "Event|Time|Decision", [["View","09:00","Start the clock"],["Purchase","09:02","Too early"],["Cart","09:10","First valid cart"],["Purchase","09:20","Valid purchase"]]),
        "Anchor the deadline to the required step. For a strict sequence, require each next time to be greater than the previous one."
      ],
      example("Measure conversion after each user’s first view", "Find a cart and purchase in order within one hour of the first view. Require strictly increasing timestamps.",
        sql(`WITH first_view AS (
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
        table("Intermediate paths before counting funnel steps", "user_id|viewed_at|cart_at|paid_at", [[1,"09:00","09:10","09:30"],[2,"09:05","09:20",null],[3,"09:08",null,null]]),
        "Three users viewed, two reached the cart and one purchased in time. The purchase before the cart cannot complete the funnel."
      )
    )
  ]),
  chapter("metrics", "Experiment and Business Metrics", "Make counting units, attribution windows, and denominators explicit.", [
    lesson("business-metrics", "Metric Grain, Distinct Counts, and Safe Denominators", "Essential", [118],
      "Define numerator and denominator at the same entity and reporting grain.",
      [
        "Define the eligible population before counting outcomes. Numerator and denominator should count the same kind of entity.",
        table("One cancelled order with three items and one completed order with one item", "Unit|Cancelled|Total|Rate", [["Orders",1,2,"50%"],["Items",3,4,"75%"]]),
        "Deduplicate repeated events or count distinct orders. A market without eligible orders has an undefined rate."
      ],
      example("Report cancellations by market", "Include all markets. Count each order at most once even if it has repeated cancellation events.",
        table("Intermediate order-level flags", "market_id|order_id|cancellation events|is_cancelled", [["A",11,3,true],["A",12,0,false],["B",21,0,false]]),
        sql(`SELECT m.market_id,
       COUNT(o.order_id) FILTER (WHERE o.is_cancelled)::numeric
           / NULLIF(COUNT(o.order_id), 0) AS cancellation_rate
FROM markets m LEFT JOIN order_flags o USING (market_id)
GROUP BY m.market_id
ORDER BY m.market_id;`),
        table("Final metrics including a market with no orders", "market_id|cancellation_rate", [["A",0.5],["B",0],["C",null]]),
        "Market A contributes one cancelled order to the numerator, even though the source contains three cancellation events. Market C stays in the result with an undefined rate."
      )
    ),
    lesson("attribution", "Attribution Windows and Conversion Flags", "Standard", [61],
      "Translate event history into one outcome per eligible assignment.",
      [
        "Credit an event only when its user and timestamp match the assignment window. EXISTS gives one flag even for repeated purchases.",
        table("Seven days starting April 1 at 09:00", "Order time|Credited?", [["Apr 1, 08:59","No"],["Apr 1, 09:00","Yes"],["Apr 8, 09:00","No"]]),
        "If the analysis requires complete windows, exclude assignments whose window extends past the observation cutoff."
      ],
      example("Who converted within seven days?", "Data is complete up to April 10 at midnight, exclusive. Use one assignment per user and UTC clock times.",
        table("assignments", "uid|assigned", [[1,"2025-04-01"],[2,"2025-04-01"],[3,"2025-04-05"],[4,"2025-04-03"]]),
        table("orders", "uid|placed", [[1,"2025-04-01"],[1,"2025-04-02"],[2,"2025-04-08"],[3,"2025-04-06"]]),
        sql(`SELECT a.uid, EXISTS (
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
    lesson("experiments", "Assignment Grain and Event Attribution", "Standard", [114],
      "Convert an experiment’s event log into one outcome row per assigned unit.",
      [
        "Start with one row per assigned user. Reduce all qualifying events to an outcome for that user before comparing variants.",
        table("One variant", "User|Orders|Converted", [["Ada",3,1],["Ben",0,0],["Chen",1,1]]),
        "The conversion rate is 2/3. Averaging a 0/1 flag includes users with no purchase. Moving the event filter into WHERE can drop them."
      ],
      example("Compare conversion and support volume by assigned variant", "For each assigned user, set converted to 1 if they purchased within the observation window and tally their support tickets.",
        table("Intermediate assignment-level outcomes", "user_id|variant|purchases|converted|support tickets", [[1,"A",2,1,1],[2,"A",0,0,0],[3,"B",1,1,3],[4,"B",0,0,0]]),
        sql(`SELECT variant, COUNT(*) AS assigned,
       AVG(converted::numeric) AS conversion,
       AVG(support_tickets::numeric) AS tickets_per_user
FROM user_outcomes GROUP BY variant
ORDER BY variant;`),
        table("Variant-level measurements", "variant|assigned|conversion|tickets_per_user", [["A",2,0.5,0.5],["B",2,0.5,1.5]]),
        "Conversion is equal in this data. The support guardrail differs. Reporting these values is the aggregation step. Estimating uncertainty or significance requires a separate statistical analysis."
      )
    ),
    lesson("allocation", "Proportional Allocation and Rounding", "Optional", [131],
      "Distribute a fixed total across lines and preserve every cent.",
      [
        "Multiply the total cents by each weight divided by the sum of weights. For nonnegative amounts and positive total weight, start with the whole cents.",
        table("FLOOR returns the greatest integer at or below its input", "Expression|Whole cents|Remainder", [["FLOOR(3.75)",3,0.75],["FLOOR(6.25)",6,0.25]]),
        "Assign leftover cents in descending remainder order. Break ties with the line ID. Check that allocated cents sum to the original total."
      ],
      example("Split a shipping fee", "Allocate 10 cents to three equally priced lines of one order.",
        table("lines", "id|price", [[1,5],[2,5],[3,5]]),
        sql(`WITH quotas AS (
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
  chapter("engineering", "Data Engineering SQL Patterns", "Build repeatable transformations and preserve history.", [
    lesson("quality", "Business Keys, Deterministic Deduplication, and Data Checks", "Essential", [105,123],
      "Define what makes two rows duplicates and decide which version survives.",
      [
        "A business key identifies one entity across repeated imports. Normalize that key before grouping duplicates or choosing a surviving row.",
        table("Normalized email key", "Raw email|Key|Action", [[" Ada@X ","ada@x","Compare timestamps"],["ada@x","ada@x","Resolve ties by ID"],["   ",null,"Separate for review"]]),
        "To flag duplicates, group by the key and keep counts above one. To retain a full record, use ROW_NUMBER with a stable tie-breaker."
      ],
      example("Retain the latest contact version by normalized email", "Assume surrounding spaces and case are immaterial, and send blank or missing email keys to a separate quality stream.",
        sql(`WITH normalized AS (
    SELECT row_id, NULLIF(LOWER(TRIM(email)), '') AS email_key, ingested_at
    FROM contact_import
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (
        PARTITION BY email_key ORDER BY ingested_at DESC, row_id DESC
    ) AS rn
    FROM normalized WHERE email_key IS NOT NULL
)
SELECT row_id, email_key FROM ranked WHERE rn = 1 ORDER BY email_key;`),
        table("Intermediate ranked rows", "row_id|email_key|ingested_at|rn", [[12,"a@example.com","10:00",2],[19,"a@example.com","10:00",1],[33,"b@example.com","11:00",1]]),
        "Rows 19 and 33 survive. Check source and target row counts and business totals at the same grain when reconciling a load. Equal totals can still hide missing or duplicated keys."
      )
    ),
    lesson("change-detection", "Snapshot Differences and Change Classification", "Essential", [1026],
      "Identify inserts, updates and deletes without missing NULL transitions.",
      [
        "Match complete snapshots by a unique non-null key. FULL JOIN exposes unmatched rows. Compare attributes with IS DISTINCT FROM to detect NULL transitions.",
        table("Classify each key", "Before|After|Action", [["Absent","Present","Insert"],["Present","Absent","Delete"],["NULL city","LA","Update"],["NULL city","NULL city","No change"]]),
        "A pair such as (city, tier) can be compared as one row. A missing key implies deletion only when the source is complete."
      ],
      example("Produce a change set", "Classify changed accounts while suppressing unchanged rows.",
        table("before_load", "id|city|tier", [[1,null,1],[2,"NY",2],[3,null,1]]),
        table("after_load", "id|city|tier", [[1,"LA",1],[3,null,1],[4,"NY",2]]),
        sql(`SELECT COALESCE(a.id, b.id) AS id,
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
    lesson("incremental", "Watermarks, Composite Cursors, and Idempotency", "Essential", [110],
      "Resume batches safely and make reruns converge to the same result.",
      [
        "A watermark records the last successful position. For ties use a unique second key. A row comparison checks the first differing field.",
        table("After (10:00, 42), ascending", "Position|Read?|Reason", [["10:00, 42","No","Already processed"],["10:00, 43","Yes","Later ID"],["10:01, 1","Yes","Later time"]]),
        "Save the cursor after the target write succeeds. Make writes idempotent so replaying a batch leaves the same result."
      ],
      example("Resume an export inside a tied timestamp", "The last successful position is (10:00, 42). Read strictly later positions first.",
        sql(`SELECT updated_at, change_id
FROM changes
WHERE (updated_at, change_id) > (TIMESTAMP '2025-01-20 10:00:00', 42)
ORDER BY updated_at, change_id;`),
        table("Candidate rows with all timestamps on January 20", "updated_at|change_id|eligible", [["09:59",99,"no"],["10:00",41,"no"],["10:00",43,"yes"],["10:01",12,"yes"]]),
        "Filtering on time alone would lose change 43. Both cursor fields must be non-null and stable."
      )
    ),
    lesson("late-data", "Late Arrivals, Lookback Windows, and Backfills", "Essential", [1025],
      "Use arrival time to discover affected keys and event time to repair the right totals.",
      [
        "Arrival date tells you what changed. Business date tells you which totals to replace. A lookback rechecks recent arrivals.",
        table("Rebuild through April 5", "Sale date|Arrival|Amount|Contribution", [["Apr 2","Apr 2",10,"Original"],["Apr 2","Apr 5",4,"Late"],["Apr 2","Apr 6",2,"Outside cutoff"]]),
        "Collect affected days and recompute each from all records available by the cutoff. Backfill older days if late rows can exceed the lookback."
      ],
      example("Repair a late sales day", "Find affected dates for the April 5 load. Each sale appears once, and its business date never changes.",
        table("sales", "sold|arrived|amount", [["2025-04-01","2025-04-01",30],["2025-04-02","2025-04-02",50],["2025-04-01","2025-04-05",8],["2025-04-05","2025-04-05",10]]),
        sql(`WITH affected AS (
  SELECT DISTINCT sold FROM sales WHERE arrived = DATE '2025-04-05'
)
SELECT sold, SUM(amount) AS replacement
FROM sales JOIN affected USING (sold)
WHERE arrived <= DATE '2025-04-05'
GROUP BY sold ORDER BY sold;`),
        table("Result", "sold|replacement", [["2025-04-01",38],["2025-04-05",10]]),
        "April 1 needs 30 + 8, not just the new 8. A three-day event-time lookback misses that sale. If a correction moves a sale between dates, repair both dates, including a date left with no rows."
      )
    ),
    lesson("cdc", "Change Data Capture and Versioned UPSERT", "Essential", [111],
      "Apply inserts, updates, and deletes in source order and handle repeated delivery.",
      [
        "Change data capture (CDC) records ordered operations. Compact a batch to its latest operation per key before applying it.",
        table("For one account", "Sequence|Operation|State after application", [[3,"Insert","Active"],[5,"Delete","Deleted at 5"],[4,"Late update","Ignore stale version"]]),
        "An upsert inserts a missing key or updates a matching one. Keep the delete marker and sequence so a late update cannot restore a deleted row.",
        table("PostgreSQL upsert", "Clause|Purpose", [["INSERT INTO ... SELECT","Supply proposed rows from the batch."],["ON CONFLICT (id) DO UPDATE","Update an existing unique ID."],["SET ... = EXCLUDED.seq","Read the incoming sequence."],["WHERE EXCLUDED.seq > t.seq","Apply only newer versions."],["RETURNING","Show rows that actually changed."]])
      ],
      example("Build the application batch from a CDC log", "Keep the latest full-image change for each account. Preserve operation D so the applying stage sees the deletion.",
        sql(`SELECT DISTINCT ON (account_id) account_id, source_seq, op, balance
FROM account_events
ORDER BY account_id, source_seq DESC;`),
        table("Latest operation after batch compaction", "account_id|events in source order|latest op|intended effect", [[1,"I(20), U(25)","U","write 25"],[2,"I(50), D","D","apply deletion"],[3,"D, I(10)","I","write 10"]]),
        "Keep deletes during compaction. Otherwise the target may retain a row the source removed."
      ),
      example("Apply only newer versions", "Account state has a primary key on id and a non-NULL sequence. Each batch contains one full image per key. Keep a tombstone for a deletion.",
        table("account_state", "id|seq|deleted", [[1,9,false],[2,3,false]]),
        table("batch", "id|seq|deleted", [[1,8,true],[2,5,true],[3,1,false]]),
        sql(`WITH applied AS (
  INSERT INTO account_state AS t (id, seq, deleted)
  SELECT id, seq, deleted FROM batch
  ON CONFLICT (id) DO UPDATE
    SET seq = EXCLUDED.seq, deleted = EXCLUDED.deleted
    WHERE EXCLUDED.seq > t.seq
  RETURNING id, seq, deleted
)
SELECT * FROM applied ORDER BY id;`),
        table("Result", "id|seq|deleted", [[2,5,true],[3,1,false]]),
        "The stale row is skipped. Replaying the same batch changes nothing. This write example requires a writable database. Exercises run read-only."
      )
    ),
    lesson("scd", "SCD Type 2, NULL-Safe Comparisons, and Temporal Joins", "Essential", [112,109],
      "Preserve historical versions, detect changes, and join facts to the version valid at event time.",
      [
        "A Type 2 dimension keeps one version per validity interval. A change closes the old version and opens another at the same instant.",
        table("Customer 7 moves on July 1", "Region|Start inclusive|End exclusive|Matches", [["East","Jan 1","Jul 1","Jun 30"],["West","Jul 1",null,"Jul 1"]]),
        "Compare incoming attributes with the open version. A fact should match at most one interval for its key. Overlaps duplicate facts and gaps leave them unmatched."
      ],
      example("Identify new customer versions", "Which customers need a version if the incoming region is new or changed?",
        table("Current comparison", "id|Open region|Incoming", [[1,"East","West"],[2,null,null],[3,"No row","North"]]),
        sql(`SELECT s.id
FROM snapshot s LEFT JOIN history h
  ON s.id = h.id AND h.valid_to IS NULL
WHERE h.id IS NULL OR s.region IS DISTINCT FROM h.region
ORDER BY s.id;`),
        table("Result", "id", [[1],[3]])
      ),
      example("Find the customer region at purchase time", "Return each purchase with the customer region valid at the purchase timestamp, preserving purchases whose dimension version has not arrived.",
        table("customer_dim", "customer_id|region|valid_from|valid_to", [[7,"East","2025-01-01","2025-07-01"],[7,"West","2025-07-01",null]]),
        sql(`SELECT f.purchase_id, f.customer_id, f.purchased_at::date AS purchase_day, d.region
FROM purchases f LEFT JOIN customer_dim d
  ON f.customer_id = d.customer_id
 AND f.purchased_at >= d.valid_from
 AND (d.valid_to IS NULL OR f.purchased_at < d.valid_to)
ORDER BY f.purchase_id;`),
        table("Result at the history boundary", "purchase_id|customer_id|purchase_day|region", [[101,7,"2025-06-30","East"],[102,7,"2025-07-01","West"],[103,9,"2025-07-01",null]]),
        "The exclusive end prevents the July 1 purchase from matching both versions. If a correction arrives inside a historical interval, a backfill may need to split the interval and revalidate affected fact matches."
      )
    ),
    lesson("json", "JSONB Extraction and LATERAL Array Expansion", "Optional", [132],
      "Turn nested payloads into typed records while preserving empty parents.",
      [
        "JSONB holds structured values. Keep arrays as JSON until expansion. Extract scalar text and cast it before arithmetic.",
        table("For a payload with one line of quantity 2", "Expression|Meaning|Result", [["payload -> 'lines'","Read a JSON array","[{\"qty\":2}]"],["jsonb_array_elements(lines)","Emit one row per element","{\"qty\":2}"],["line ->> 'qty'","Get the field as text","\"2\""],["(line ->> 'qty')::int","Convert text to an integer",2]]),
        "Use LEFT JOIN LATERAL to preserve a parent with an empty array. Count the child value to exclude its NULL placeholder."
      ],
      example("Units in a nested order", "Each payload has a lines array of objects with integer quantities. Include empty orders.",
        table("inbox", "id|payload", [[1,"{\"lines\":[{\"qty\":2},{\"qty\":3}]}"],[2,"{\"lines\":[]}"]]),
        sql(`SELECT i.id, COUNT(x.line) AS line_count,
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

// Plan interpretation exercises are read directly in the lesson.
const checks = {
  "plans": [
    table("Plan reading exercise", "Node|Estimated rows|Actual rows per loop|Loops", [["Seq Scan on accounts",20,4000,1],["Index Scan on invoices",2,3,4000]]),
    "Which estimate is furthest off? How many invoice rows does the inner scan emit across all loops? Which index order suits equality on account_id followed by a range on issued_at?"
  ],
  "partitions": [
    "A report reads March 31 through April 2 inclusive. With monthly partitions, which scans should remain in the plan?"
  ],
  "join-plans": [
    table("Illustrative execution counts", "Node|Rows per loop|Loops", [["Nested Loop",16000,1],["Outer scan",8000,1],["Inner index lookup",2,8000]]),
    "How many inner lookups ran? If the same keys and duplicates are joined with a hash join, what happens to the result count?"
  ]
};

// Practice tags are independent of the ordered Learn curriculum.
const related = {
  "select": [4],
  "distinct": [135],
  "predicates": [4,48,119],
  "nulls": [4,48,112],
  "case": [12,36,83],
  "expressions": [14,19,83],
  "strings": [13,105,106],
  "dates": [6,10,15,38,46,60,74,82,88,91,119],
  "timezone": [128],
  "join-types": [9,11,34,47,53,56,67,69,72,73,75,77,81,95,106],
  "join-filter": [3,29,44,65,69,75,81,118,121],
  "self-join": [11,34,56,77,90,95],
  "intervals": [58,82,90,109,114,124],
  "cross-join": [58,121],
  "full-join": [53,115],
  "groups": [5,6,7,8,9,17,20,21,22,40,45,64,66,68,70,75,99],
  "count": [1,8,16,29,75,99,118],
  "sum": [12,20,21,65,72],
  "avg": [10,32,84,87],
  "min": [6,17,46,79],
  "max": [6,17,43,64],
  "totals": [6,10,17,32,74],
  "having": [7,8,22,66,70,75],
  "count-join": [16,29,69,75],
  "with-basics": [1,16,22],
  "two-stage": [1,16],
  "ratios": [5,12,13,14,18,25,29,47,48,61,71,74,80,83,84,118],
  "pivot": [5,13,25,80],
  "weighted": [18,86],
  "join-fanout": [44,69,71,96,108,115,118],
  "distributions": [32],
  "subtotals": [133],
  "scalar": [17,24,46,64,67,70,76,79,87,97],
  "group-max": [24,43,46,64,79],
  "exists": [2,3,4,29,35,44,48,67,70,81,93,97,104,105,121],
  "membership": [3,70,97],
  "division": [2,35,104],
  "sets": [31,53,77,97,103,115,122],
  "top-n": [7,19,24,27,28,33,38,40,56,68,78,93],
  "first-latest": [23,30,36,39,42,43,46,79,87,123],
  "lag": [37,42,50,59,60,62,63,88,89,94],
  "frames": [30,31,51,52,57,85,91,107,117,134],
  "running-total": [31,51,57,85,91,116],
  "moving-average": [26,107,117,134],
  "value-functions": [23,39,125],
  "window-share": [39,47,126],
  "quantiles": [127],
  "frequencies": [52,57],
  "cte": [1,16,20,27,34,37,38,66,68,76,96,108],
  "streaks": [41,54,55,59,100],
  "sessions": [59,63,100,116],
  "fill": [30],
  "interval-islands": [90,129],
  "recursive": [95,113],
  "rewrites": [3,76,97,108,119,121],
  "plans": [115,119,120],
  "partitions": [119,121],
  "keyset": [110,120],
  "join-plans": [108,115],
  "cohorts": [58,60,82,88,91,94,102,107,121,124],
  "growth": [50,60,88],
  "active": [49,94,130],
  "cohort-age": [49,94,98,102],
  "retention": [42,49,53,61,92,94,98,102],
  "funnel": [29,61,62,92,101,114],
  "business-metrics": [14,18,71,83,84,92,114,118,124],
  "attribution": [61,92,114],
  "experiments": [61,92,114,118],
  "allocation": [131],
  "quality": [8,16,30,44,63,104,105,106,115,123],
  "change-detection": [111,112,115,122],
  "incremental": [110,111,120,123],
  "late-data": [110,111,115,123],
  "cdc": [111,112,115],
  "scd": [53,109,112,124],
  "json": [132]
};

export const topics = chapters.flatMap(({ id, parts }, chapterIndex) =>
  parts.map((part, index) => ({
    ...part,
    chapterId: id,
    number: (chapterIndex + 1) + '.' + (index + 1),
    checks: checks[part.id] ?? [],
    practice: related[part.id]
  }))
);
