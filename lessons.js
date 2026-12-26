const table = (title, columns, rows) => ({ title, columns: columns.split('|'), rows });
const input = (title, columns, rows) => ({ ...table(title, columns, rows), source: true });
const recap = (title, columns, rows) => ({ ...table(title, columns, rows), recap: true });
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
        table("Quick reference", "SQL|What it does", [["SELECT ... AS","Choose columns and give them output names."],["FROM","Name the source table."],["WHERE","Keep rows whose condition is true."],["ORDER BY","Sort in ascending (ASC) or descending (DESC) order."],["LIMIT","Return at most the requested number of rows."]]),
        "An alias is a temporary name for an output column. WHERE uses input names. ORDER BY can use an alias. SELECT * returns all columns.",
        "Use single quotes around text values. Numbers can be written directly. A final semicolon ends the statement."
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
        "Ticket 12 has the highest priority overall. Its team is 9, so it never enters the sort.",
        recap("How to read this query", "Step|Clause|Effect", [[1,"FROM tickets","Start with every ticket."],[2,"WHERE team_id = 8","Keep rows for team 8."],[3,"SELECT ticket_id AS id, priority","Choose two columns and rename the first."],[4,"ORDER BY priority DESC, id ASC","DESC puts the largest priority first. ASC is the default. Break ties by smaller ID."],[5,"LIMIT 2","Return at most two rows. Without a sort, any two matches could appear."]])
      )
    ),
    lesson("distinct", "DISTINCT and Selected Columns", "Essential", [1005],
      "Predict which duplicates disappear when you choose different columns.",
      [
        table("Quick reference", "SQL|What it does", [["SELECT a, b","Keep one output row per input row."],["SELECT DISTINCT a","Return each value of a once."],["SELECT DISTINCT a, b","Return each distinct pair once."]]),
        "Columns omitted from SELECT have no effect on DISTINCT. Add a column to the output and two previously identical rows can become different."
      ],
      example("One row per customer and store", "List each customer and store combination once.",
        table("purchases", "id|customer|store|amount", [[101,"Maya","East",60],[102,"Maya","East",40],[103,"Maya","West",60]]),
        sql(`SELECT DISTINCT customer, store
FROM purchases
ORDER BY customer, store;`),
        table("Selected columns before DISTINCT", "customer|store", [["Maya","East"],["Maya","East"],["Maya","West"]]),
        table("Result", "customer|store", [["Maya","East"],["Maya","West"]]),
        "The East purchases project to the same pair. Neither amount survives because the query never selects amount.",
        recap("Change only the selected columns", "SQL expression|Rows|Why?", [["SELECT DISTINCT customer",1,"All three rows have the same customer."],["SELECT DISTINCT customer, store",2,"The first two purchases share a store."],["SELECT DISTINCT customer, amount",2,"The first and third share an amount."]])
      )
    ),
    lesson("predicates", "Comparisons, AND, OR, NOT, IN and BETWEEN", "Essential", [1003],
      "Combine conditions without letting one branch bypass a filter.",
      [
        table("Building a condition", "Expression|Meaning", [["x = 5 / x <> 5","Equal to 5 / different from 5"],["x > 5 / x >= 5","Above 5 / at least 5"],["x < 5 / x <= 5","Below 5 / at most 5"],["x BETWEEN 2 AND 4","Includes 2 and 4"],["state IN ('open', 'queued')","Either listed value matches"],["NOT A","Reverse a true or false condition"],["A AND B / A OR B","Both true / at least one true"]]),
        "A condition tests a row. When values are known, the test returns true or false.",
        "NOT binds before AND, then OR. Use parentheses to make alternatives explicit.",
        table("Why parentheses matter", "A|B|C|A OR (B AND C)|(A OR B) AND C", [[true,false,false,true,false],[false,true,true,true,true]])
      ],
      example("Filtering with AND, OR, and BETWEEN", "Keep open or queued tickets in teams 2 through 4, inclusive.",
        table("queue", "id|team|state", [[1,1,"open"],[2,2,"open"],[3,4,"queued"],[4,3,"closed"]]),
        sql(`SELECT id FROM queue
WHERE (state = 'open' OR state = 'queued')
  AND team BETWEEN 2 AND 4
ORDER BY id;`),
        table("Evaluate each condition before WHERE", "id|open OR queued|team BETWEEN 2 AND 4|Both true?", [[1,true,false,false],[2,true,true,true],[3,true,true,true],[4,false,true,false]]),
        table("Result", "id", [[2],[3]]),
        "AND binds more tightly than OR. Without parentheses, open ticket 1 bypasses the team filter. The grouped condition can also be written as state IN ('open', 'queued')."
      )
    ),
    lesson("nulls", "NULL, Three-Valued Logic and IS DISTINCT FROM", "Essential", [4,1004,135],
      "Test for missing values and distinguish unknown from false.",
      [
        table("Quick reference", "SQL|What it does", [["x IS NULL","Test whether x is missing."],["x = y","Return unknown if either value is NULL."],["x IS DISTINCT FROM y","Detect a change, treating two NULLs as equal."],["WHERE","Keep only true. Drop false and unknown."]]),
        "NULL marks an unknown or missing value. Comparing it with = or <> gives UNKNOWN. WHERE keeps only TRUE, so FALSE and UNKNOWN both drop out.",
        table("Ordinary comparisons", "x|x = 0|x <> 0|x IS NULL|x IS NOT NULL", [[0,true,false,false,true],[5,false,true,false,true],[null,"unknown","unknown",true,false]]),
        table("A missing comparison combined with a known condition", "p|NOT p|p AND FALSE|p OR TRUE|p AND TRUE|p OR FALSE", [["Unknown","Unknown","False","True","Unknown","Unknown"]]),
        "NOT UNKNOWN stays UNKNOWN. Use IS NULL to find missing values. Two missing values form one duplicate group under DISTINCT.",
        "IS DISTINCT FROM answers “did it change?” even when one side is missing. IS NOT DISTINCT FROM gives the opposite result.",
        table("Comparing for changes", "old|new|IS DISTINCT FROM|IS NOT DISTINCT FROM", [[5,5,false,true],[5,0,true,false],[null,5,true,false],[null,null,false,true]]),
        "ORDER BY x NULLS LAST places missing values after known values. NULLS FIRST places them before known values."
      ],
      example("Find unassigned tickets", "Return tickets without an owner.",
        table("tickets", "id|owner", [[1,"Kim"],[2,null],[3,"Rae"]]),
        sql(`SELECT id FROM tickets
WHERE owner IS NULL
ORDER BY id;`),
        table("Evaluate the filter", "id|owner IS NULL", [[1,false],[2,true],[3,false]]),
        table("Result", "id", [[2]]),
        "owner = NULL would evaluate to UNKNOWN on all three rows."
      ),
      example("Which discounts differ from zero?", "Compare ordinary inequality with a rule that also includes missing discounts.",
        table("offers", "id|discount", [[1,10],[2,0],[3,null]]),
        sql(`SELECT id, discount, discount = 0 AS zero,
       NOT (discount = 0) AS nonzero,
       discount IS DISTINCT FROM 0 AS different
FROM offers ORDER BY id;`),
        table("Compare each discount with zero", "id|discount = 0|NOT (discount = 0)", [[1,"TRUE","FALSE"],[2,"FALSE","TRUE"],[3,"UNKNOWN","UNKNOWN"]]),
        table("Result", "id|discount|zero|nonzero|different", [[1,10,false,true,true],[2,0,true,false,false],[3,null,null,null,true]]),
        "WHERE discount <> 0 keeps only row 1. Row 3 might have a zero discount, so the comparison cannot establish a match. WHERE discount IS DISTINCT FROM 0 keeps rows 1 and 3."
      ),
      example("Repeated missing values", "Which destinations remain after removing duplicates?",
        table("stops", "route|destination", [["A",null],["A",null],["A","West"],["B",null]]),
        sql(`SELECT DISTINCT route, destination FROM stops
ORDER BY route, destination NULLS LAST;`),
        table("How DISTINCT groups identical pairs", "route|destination|Occurrences", [["A",null,2],["A","West",1],["B",null,1]]),
        table("Result", "route|destination", [["A","West"],["A",null],["B",null]])
      )
    ),
    lesson("case", "CASE, WHEN and ELSE", "Essential", [1006],
      "Assign one label to each row using ordered rules.",
      [
        table("Quick reference", "SQL|What it does", [["CASE WHEN condition THEN value","Return the value for the first true condition."],["ELSE value","Supply the fallback. Omitting ELSE gives NULL if no condition matches."],["END","Close the expression."]]),
        "For equality only, CASE state WHEN 'ok' THEN 1 ELSE 0 END is shorthand for CASE WHEN state = 'ok' THEN 1 ELSE 0 END."
      ],
      example("Label test results", "Keep one label per score.",
        table("tests", "id|score", [[1,95],[2,75],[3,42],[4,null]]),
        sql(`SELECT id,
       CASE WHEN score IS NULL THEN 'missing'
            WHEN score >= 90 THEN 'high'
            WHEN score >= 60 THEN 'pass'
            ELSE 'retry' END AS result
FROM tests ORDER BY id;`),
        table("Which branch wins?", "id|score IS NULL|score >= 90|score >= 60|First match", [[1,false,true,true,"high"],[2,false,false,true,"pass"],[3,false,false,false,"ELSE"],[4,true,null,null,"missing"]]),
        table("Result", "id|result", [[1,"high"],[2,"pass"],[3,"retry"],[4,"missing"]]),
        "The table compares all tests to show which ones overlap. CASE stops at the first true test, so 95 receives high."
      )
    ),
    lesson("arithmetic", "Arithmetic, CAST and ROUND", "Essential", [1045,19],
      "Choose numeric types before division and round the final result.",
      [
        table("Quick reference", "SQL|What it does", [["cost / tickets","With integer inputs, PostgreSQL discards the fractional part."],["CAST(cost AS numeric) / tickets","Convert before dividing to preserve fractions."],["ROUND(x, 2)","Round a numeric result to two decimal places."]]),
        table("Numbers and operations", "Notation|Meaning|Example", [["int or integer","Whole number","7"],["numeric","Exact decimal value","7.25"],["+ and -","Add or subtract","8 - 3 = 5"],["* and /","Multiply or divide before addition","2 + 3 * 4 = 14"],["( )","Calculate the enclosed expression first","(2 + 3) * 4 = 20"]]),
        "A function takes inputs called arguments and returns a result. In a call like name(value, option), commas separate the arguments. CAST uses the special form CAST(value AS type).",
        table("PostgreSQL arithmetic", "Expression|Meaning|Result", [["1 / 4","Two integer inputs discard the fractional part.",0],["CAST(1 AS numeric)","Change the type before dividing. The value is still one.",1],["1::numeric / 4","::numeric is the short form of the same cast.",0.25],["ROUND(2.675, 2)","The first argument is the number. The second sets the decimal places.",2.68],["ROUND(2.675)","Omit the scale to round to a whole number.",3]]),
        "Casting after integer division cannot recover a lost fraction."
      ],
      example("Cost per ticket", "The number of tickets is always positive. How much did each ticket cost?",
        table("purchases", "id|cost|tickets", [[1,5,2],[2,10,3]]),
        sql(`SELECT id, cost / tickets AS whole,
       ROUND(CAST(cost AS numeric) / tickets, 2) AS per_ticket
FROM purchases ORDER BY id;`),
        table("Before rounding to two decimal places", "id|Integer division|Decimal division", [[1,"5 / 2 = 2","5.0 / 2 = 2.5"],[2,"10 / 3 = 3","10.0 / 3 ≈ 3.333…"]]),
        table("Result", "id|whole|per_ticket", [[1,2,2.5],[2,3,3.33]])
      )
    ),
    lesson("expressions", "COALESCE, NULLIF and Safe Division", "Essential", [1049,1007],
      "Handle missing values and protect a division without losing fractions.",
      [
        recap("Fallbacks and missing values", "Expression|Meaning|Result", [["COALESCE(NULL, 5, 9)","Return the first non-NULL argument.",5],["COALESCE(0, 5)","Zero is known. Stop there.",0],["COALESCE(NULL, NULL)","No known argument remains.",null],["NULLIF(0, 0)","Return NULL when the two arguments are equal.",null],["NULLIF(7, 0)","Otherwise return the first argument.",7],["5 / NULLIF(0, 0)","The divisor becomes NULL before division.",null]]),
        "Dividing by zero raises an error. Use NULLIF on the denominator before dividing. COALESCE can supply a display value later.",
        "A zero rate means measured zero. A missing denominator leaves the rate undefined.",
        table("Common casts", "Target|Use", [["::int","Read whole-number text as an integer."],["::numeric","Preserve a fractional result."],["::boolean","Read true or false as a logical value."]])
      ],
      example("Use the first available label", "Prefer a nickname, then a legal name, then a fallback.",
        table("profiles", "id|nickname|legal_name", [[1,"May","Maya"],[2,null,"Jo"],[3,null,null]]),
        sql(`SELECT id, COALESCE(nickname, legal_name, 'Guest') AS label
FROM profiles ORDER BY id;`),
        table("First available argument", "id|COALESCE chooses", [[1,"nickname"],[2,"legal_name"],[3,"'Guest'"]]),
        table("Result", "id|label", [[1,"May"],[2,"Jo"],[3,"Guest"]])
      ),
      example("Conversion rates for quiet stores", "Label missing traffic separately from a day with no visitors and keep a measured zero.",
        table("traffic", "store|sales|visits", [[1,1,4],[2,0,4],[3,0,0],[4,0,null]]),
        sql(`SELECT store,
       CASE WHEN visits IS NULL THEN 'missing'
            WHEN visits = 0 THEN 'no visits'
            ELSE 'measured' END AS status,
       ROUND(sales::numeric / NULLIF(visits, 0), 2) AS rate,
       COALESCE(visits, 0) AS display_visits
FROM traffic ORDER BY store;`),
        table("Protect the denominator before division", "store|visits IS NULL|visits = 0|NULLIF(visits, 0)", [[1,false,false,4],[2,false,false,4],[3,false,true,null],[4,true,null,null]]),
        table("Result", "store|status|rate|display_visits", [[1,"measured",0.25,4],[2,"measured",0,4],[3,"no visits",null,0],[4,"missing",null,0]]),
        "For store 1 the denominator stays 4. For store 3 it becomes NULL. The display column hides the difference between stores 3 and 4, so calculate the rate from the original visits."
      )
    ),
    lesson("cleanup", "TRIM, LOWER and UPPER", "Essential", [1046],
      "Standardize text before comparing labels.",
      [
        recap("One text value at a time", "Expression|Meaning|Result", [["TRIM('  Ny  ')","Remove spaces from both ends.","Ny"],["LOWER('Ny')","Convert letters to lowercase.","ny"],["UPPER('Ny')","Convert letters to uppercase.","NY"],["TRIM('New York')","Keep spaces inside the name.","New York"]]),
        "Text functions transform one input row at a time. A NULL input stays NULL for each of these three functions.",
        "Read nested expressions from the inside out. Empty text ('') is a known string. It differs from NULL."
      ],
      example("Compare messy labels", "Select all forms of the label red, ignoring case and outside spaces.",
        table("tags", "id|raw", [[1," Red "],[2,"RED"],[3,"Red clay"]]),
        sql(`SELECT id, UPPER(TRIM(raw)) AS label
FROM tags WHERE LOWER(TRIM(raw)) = 'red'
ORDER BY id;`),
        table("After each operation", "id|trimmed|lowercase|kept", [[1,"Red","red",true],[2,"RED","red",true],[3,"Red clay","red clay",false]]),
        table("Result", "id|label", [[1,"RED"],[2,"RED"]])
      )
    ),
    lesson("strings", "SPLIT_PART, LIKE, ILIKE and Regular Expressions", "Standard", [1008,1048],
      "Normalize a text field and match an entire word or a pattern.",
      [
        recap("Choose a field or test a pattern", "Expression|Meaning|Result", [["SPLIT_PART('NY:east', ':', 2)","Split on the delimiter and take field 2, starting at 1.","east"],["SPLIT_PART('NY', ':', 2)","An absent positive field gives empty text.","''"],["'AB7' LIKE 'AB_'","Match the whole text. _ stands for one character.",true],["'QUEUE' ILIKE 'qu%'","Ignore case. % stands for zero or more characters.",true],["'NY:1' ~ '^[A-Z]+:[0-9]+$'","Test a case-sensitive regular expression.",true]]),
        "SPLIT_PART(text, delimiter, position) returns text. LIKE and ILIKE test patterns and return a truth value. A regular expression describes more precise character rules.",
        table("Read a regular expression", "Token|Meaning", [["^ and $","Require the beginning and end of the string."],["[A-Z] and [0-9]","One uppercase letter or one digit in these ranges."],["[^:]","One character other than a colon."],["+","Repeat the previous item one or more times."],[":","A literal colon between the two fields."]])
      ],
      example("Extract the service name", "Keep tags ending in :live regardless of case. Show the first field in lowercase.",
        table("tags", "id|raw", [[1," Mail:Live "],[2,"Web:dev"],[3,"ETL:LIVE"]]),
        sql(`SELECT id, LOWER(SPLIT_PART(TRIM(raw), ':', 1)) AS service
FROM tags WHERE TRIM(raw) ILIKE '%:live'
ORDER BY id;`),
        table("Trim, test the suffix and extract the first field", "id|TRIM(raw)|Ends in :live (any case)?|First field if kept", [[1,"Mail:Live",true,"Mail"],[2,"Web:dev",false,"—"],[3,"ETL:LIVE",true,"ETL"]]),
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
        table("Evaluate the three WHERE conditions", "id|Matches pattern?|Nonempty site?|Second field is urgent?|Keep?", [[1,true,true,true,true],[2,true,true,false,false],[3,false,true,true,false],[4,true,false,true,false]]),
        table("Result", "id|site", [[1,"NY"]]),
        "ILIKE '%urgent%' would admit “nonurgent”. The anchors enforce two fields, and the first-field check catches a site made entirely of spaces."
      )
    ),
    lesson("dates", "DATE, TIMESTAMP and INTERVAL", "Essential", [1047],
      "Compare timestamps and measure elapsed calendar days.",
      [
        recap("Choose a type", "Type|Represents|Example", [["DATE","Calendar date","2025-03-31"],["TIMESTAMP","Local date and clock time","2025-03-31 15:00"],["TIMESTAMPTZ","An instant with a zone-aware interpretation","2025-03-31 15:00+00"],["INTERVAL","An offset","1 month"]]),
        "Use a date for a calendar day, a timestamp for a point on a clock and an interval for a span of time.",
        table("Typed values and boundaries", "Expression|How to read it", [["DATE '2025-04-01'","One date. Add an integer to move by days."],["TIMESTAMP '2025-04-01'","Midnight at the start of that date."],["t::date","Keep the date and drop the clock time."],["t - INTERVAL '1 month'","Move back one calendar month."],["later_ts - earlier_ts","Elapsed interval between timestamps."]]),
        input("Input values", "d|t", [["2025-03-31","2025-03-31 15:00"]]),
        table("Date and timestamp arithmetic", "Expression|Meaning|Result", [["d + 1","Shift a date by one day","2025-04-01"],["d - DATE '2025-03-01'","Elapsed days",30],["t + INTERVAL '1 hour'","Shift a timestamp","2025-03-31 16:00"]]),
        "Use an inclusive start and exclusive end for timestamps. A last-day midnight upper bound would miss most of that day."
      ],
      example("April processing time", "Keep jobs opened in April. How many calendar dates separate opening from completion?",
        table("jobs", "id|opened|finished", [[1,"2025-04-30 23:55","2025-05-01 00:05"],[2,"2025-04-02 08:00","2025-04-02 15:00"],[3,"2025-05-01 00:00","2025-05-01 09:00"]]),
        sql(`SELECT id, finished::date - opened::date AS days
FROM jobs
WHERE opened >= TIMESTAMP '2025-04-01'
  AND opened < TIMESTAMP '2025-05-01'
ORDER BY id;`),
        table("Check the April boundary and compare calendar dates", "id|opened::date|finished::date|Opened in April?", [[1,"2025-04-30","2025-05-01",true],[2,"2025-04-02","2025-04-02",true],[3,"2025-05-01","2025-05-01",false]]),
        table("Result", "id|days", [[1,1],[2,0]]),
        "Job 1 took ten minutes but crossed midnight. Job 3 starts exactly at the excluded boundary."
      )
    ),
    lesson("periods", "DATE_TRUNC and EXTRACT", "Essential", [1009,1029],
      "Keep a period boundary or return a single numeric part.",
      [
        table("Quick reference", "SQL|What it does", [["DATE_TRUNC('month', t)","Return the start of the month, including its year."],["EXTRACT(MONTH FROM t)","Return just the month number, from 1 to 12."],["EXTRACT(YEAR FROM t)","Return just the year."]]),
        input("Input timestamp", "t", [["2025-03-31 15:00"]]),
        table("Truncating and extracting", "Expression|Meaning|Result", [["DATE_TRUNC('month', t)","Reset smaller fields to the start of the month.","2025-03-01 00:00"],["DATE_TRUNC('week', t)::date","Return Monday as a date.","2025-03-31"],["EXTRACT(MONTH FROM t)","Return the month number.",3],["EXTRACT(YEAR FROM t)","Return the year number.",2025]]),
        table("Which expression keeps the year?", "t|EXTRACT(MONTH FROM t)|DATE_TRUNC('month', t)::date", [["2024-03-31 15:00",3,"2024-03-01"],["2025-03-31 15:00",3,"2025-03-01"]])
      ],
      example("Assign March events to their reporting month", "For timestamp values stored in local business time, select March 2025 events and label them with the month start.",
        table("events", "event_at", [["2025-02-28 23:59:59.999"],["2025-03-01 00:00:00"],["2025-03-31 23:59:59.999"],["2025-04-01 00:00:00"]]),
        sql(`SELECT event_at, DATE_TRUNC('month', event_at)::date AS month_start
FROM events
WHERE event_at >= TIMESTAMP '2025-03-01'
  AND event_at <  TIMESTAMP '2025-04-01'
ORDER BY event_at;`),
        table("March predicate evaluated at the boundaries", "event_at|included|month_start", [["2025-02-28 23:59:59.999","no","—"],["2025-03-01 00:00:00","yes","2025-03-01"],["2025-03-31 23:59:59.999","yes","2025-03-01"],["2025-04-01 00:00:00","no","—"]]),
        table("Result", "event_at|month_start", [["2025-03-01 00:00:00","2025-03-01"],["2025-03-31 23:59:59.999","2025-03-01"]]),
        "The interval ends exactly at April 1 midnight. The last fraction of a second in March still qualifies."
      ),
      example("Follow-up dates", "Show a date seven days after signup and its year.",
        table("members", "id|joined", [[1,"2025-12-29"],[2,"2026-01-01"]]),
        sql(`SELECT id, joined + 7 AS due,
       EXTRACT(YEAR FROM joined + 7) AS due_year
FROM members ORDER BY id;`),
        table("Add seven days before extracting the year", "id|joined|joined + 7", [[1,"2025-12-29","2026-01-05"],[2,"2026-01-01","2026-01-08"]]),
        table("Result", "id|due|due_year", [[1,"2026-01-05",2026],[2,"2026-01-08",2026]])
      )
    ),
    lesson("timezone", "AT TIME ZONE and Local Date Boundaries", "Standard", [1010],
      "Turn an instant into the right business date, including daylight-saving changes.",
      [
        recap("Choose the operation before casting", "Input type|Expression|Result type", [["timestamptz","ts AT TIME ZONE 'America/Toronto'","timestamp"],["timestamp","ts AT TIME ZONE 'America/Toronto'","timestamptz"]]),
        "AT TIME ZONE works in two directions. Applied to a TIMESTAMPTZ it shows the local clock. Applied to a TIMESTAMP it interprets a local clock reading as an instant. UTC is the reference time.",
        table("AT TIME ZONE", "Input|SQL expression|Output", [["2025-03-09 05:00+00","ts AT TIME ZONE 'America/Toronto'","2025-03-09 00:00"],["2025-03-09 00:00","ts AT TIME ZONE 'America/Toronto'","2025-03-09 05:00+00"]]),
        "Convert both local midnights separately. A daylight-saving change can make a local day 23 or 25 hours long.",
        table("Toronto midnight boundaries in UTC", "Local day|Start (UTC)|Next midnight (UTC)|Hours", [["2025-03-09","2025-03-09 05:00","2025-03-10 04:00",23],["2025-11-02","2025-11-02 04:00","2025-11-03 05:00",25]])
      ],
      example("Toronto reporting day", "Select events on March 9 in Toronto. The input times are UTC instants.",
        table("events", "id|ts", [[1,"2025-03-09 04:59+00"],[2,"2025-03-09 05:00+00"],[3,"2025-03-10 03:59+00"],[4,"2025-03-10 04:00+00"]]),
        sql(`SELECT id, (ts AT TIME ZONE 'America/Toronto')::date AS local_day
FROM events
WHERE ts >= TIMESTAMP '2025-03-09' AT TIME ZONE 'America/Toronto'
  AND ts <  TIMESTAMP '2025-03-10' AT TIME ZONE 'America/Toronto'
ORDER BY id;`),
        table("Toronto time at each UTC instant", "id|Local timestamp|Inside March 9?", [[1,"2025-03-08 23:59",false],[2,"2025-03-09 00:00",true],[3,"2025-03-09 23:59",true],[4,"2025-03-10 00:00",false]]),
        table("Result", "id|local_day", [[2,"2025-03-09"],[3,"2025-03-09"]]),
        "The UTC bounds are 05:00 on March 9 and 04:00 on March 10. Adding 24 hours to the lower bound would incorrectly keep event 4."
      )
    )
  ]),
  chapter("joins", "Joins and Join Types", "Control matching, missing rows, and the grain of a joined result.", [
    lesson("join-types", "INNER JOIN, LEFT JOIN and RIGHT JOIN", "Essential", [67,1031],
      "Match keys and decide which unmatched rows to preserve.",
      [
        table("Quick reference", "SQL|What it does", [["INNER JOIN","Return each matching pair."],["LEFT JOIN","Keep matches and every unmatched left row."],["RIGHT JOIN","Keep matches and every unmatched right row."]]),
        "A join pairs rows from two tables. In FROM customers c, the alias c names the table. c.id means its id column. A key is a column or combination used to identify a row.",
        table("Read the matching condition", "Syntax|What is matched", [["ON c.id = o.customer_id","Column names may differ. NULL = NULL is unknown, so it produces no match."],["USING (customer_id)","Match equal names and return a single shared key."],["USING (shop, day)","Both columns must match."],["LEFT OUTER JOIN","OUTER is optional. The left input is preserved."],["No matching row","An outer join fills the absent side with NULLs. A matched row can still have missing attributes."]]),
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
        table("Which rows survive this join?", "c.customer_id|o.customer_id|o.order_id|Keep?", [[1,1,11,true],[1,1,12,true],[2,null,null,false],[null,3,14,false]]),
        table("Result", "customer_id|order_id", [[1,11],[1,12]])
      ),
      example("Show orders alongside the customer directory", "Keep every customer, including those without orders.",
        table("customers", "customer_id", [[1],[2]]),
        table("orders", "order_id|customer_id", [[11,1],[12,1],[14,3]]),
        sql(`SELECT c.customer_id, o.order_id
FROM customers c
LEFT JOIN orders o USING (customer_id)
ORDER BY c.customer_id, o.order_id;`),
        table("Which rows survive this join?", "c.customer_id|o.customer_id|o.order_id|Keep?", [[1,1,11,true],[1,1,12,true],[2,null,null,true],[null,3,14,false]]),
        table("LEFT JOIN output", "customer_id|order_id", [[1,11],[1,12],[2,null]]),
        "Customer 1 appears twice. Customer 2 appears with NULL because the left table is preserved. Order 14 has no matching left row."
      ),
      example("Keep every order", "Keep every order. Which order has no known customer?",
        table("customers", "customer_id", [[1],[2]]),
        table("orders", "order_id|customer_id", [[11,1],[12,1],[14,3]]),
        sql(`SELECT o.order_id, c.customer_id
FROM customers c RIGHT JOIN orders o ON c.customer_id = o.customer_id
ORDER BY o.order_id;`),
        table("Which rows survive this join?", "c.customer_id|o.customer_id|o.order_id|Keep?", [[1,1,11,true],[1,1,12,true],[2,null,null,false],[null,3,14,true]]),
        table("RIGHT JOIN output", "order_id|customer_id", [[11,1],[12,1],[14,null]]),
        "Order 14 is preserved because orders is on the right.",
        recap("Which rows does each join keep?", "Join|Matching pairs|Unmatched customers|Unmatched orders|Rows", [["INNER JOIN",2,0,0,2],["LEFT JOIN",2,1,0,3],["RIGHT JOIN",2,0,1,3]])
      )
    ),
    lesson("join-filter", "ON versus WHERE in an Outer Join", "Essential", [1015,3],
      "Apply a right-side condition without dropping unmatched left rows.",
      [
        table("Quick reference", "SQL|What it does", [["LEFT JOIN ... ON","Decide which right rows can match. Keep the left row even if none match."],["WHERE","Filter the joined rows, including any NULL placeholders."],["WHERE o.id IS NULL","Keep unmatched rows if every real order has a non-NULL ID."]])
      ],
      example("Keep unpaid customers visible", "Show paid order IDs beside every customer. Include customers without paid orders.",
        table("customers", "id", [[1],[2],[3]]),
        table("orders", "id|customer_id|status", [[11,1,"paid"],[12,2,"pending"]]),
        sql(`SELECT c.id, o.id AS paid_order
FROM customers c LEFT JOIN orders o
  ON o.customer_id = c.id AND o.status = 'paid'
ORDER BY c.id, o.id;`),
        table("Check each customer before adding NULL placeholders", "c.id|Order with matching ID|Order status|Matches both ON tests?", [[1,11,"paid",true],[2,12,"pending",false],[3,null,null,false]]),
        table("Result", "id|paid_order", [[1,11],[2,null],[3,null]]),
        "Customer 2 has only a pending order. Customer 3 has none. Both survive. Adding WHERE o.id IS NULL would keep just these two customers.",
        "Move the status condition from ON to WHERE, keeping the customer ID match in ON.",
        recap("Which customers survive?", "c.id|Original match|AND o.status = 'paid' in ON|WHERE o.status = 'paid'", [[1,"paid","Order 11","Order 11"],[2,"pending","NULL order fields","Removed (false)"],[3,null,"NULL order fields","Removed (unknown)"]])
      )
    ),
    lesson("self-join", "Self Joins", "Essential", [11],
      "Use two aliases for one table to look up a manager or compare related rows.",
      [
        table("Read the aliases", "Expression|Role", [["staff AS e","Start with each employee."],["staff AS m","Look up a manager in the same directory."],["e.manager_id = m.id","Follow the employee’s reference to the manager’s unique ID."]]),
        "A self join gives the same table two roles in a query. For an employee directory, one row describes an employee and another describes that employee’s manager.",
        "Self describes which table you join. INNER or LEFT determines which rows survive. Use LEFT JOIN to keep employees who have no matching manager."
      ],
      example("Who reports to whom?", "List every employee and their direct manager. Keep the head of the team.",
        table("staff", "id|name|manager_id|salary", [[1,"Jo",null,90],[2,"Kim",1,95],[3,"Pat",1,85],[4,"Sam",2,95]]),
        sql(`SELECT e.name AS employee, m.name AS manager
FROM staff AS e
LEFT JOIN staff AS m ON e.manager_id = m.id
ORDER BY e.id;`),
        table("After the join", "e.id|e.manager_id|m.id|m.name", [[1,null,null,null],[2,1,1,"Jo"],[3,1,1,"Jo"],[4,2,2,"Kim"]]),
        table("Result", "employee|manager", [["Jo",null],["Kim","Jo"],["Pat","Jo"],["Sam","Kim"]]),
        "Kim appears as an employee under Jo and as Sam’s manager. An INNER JOIN would drop Jo’s employee row."
      ),
      example("Compare salaries", "Using the same staff table, find employees who earn more than their direct manager.",
        table("staff", "id|name|manager_id|salary", [[1,"Jo",null,90],[2,"Kim",1,95],[3,"Pat",1,85],[4,"Sam",2,95]]),
        sql(`SELECT e.name AS employee, e.salary, m.salary AS manager_salary
FROM staff AS e
JOIN staff AS m ON e.manager_id = m.id
WHERE e.salary > m.salary
ORDER BY e.id;`),
        table("Before the salary filter", "employee|salary|manager_salary|keep", [["Kim",95,90,"Yes"],["Pat",85,90,"No"],["Sam",95,95,"No"]]),
        table("Result", "employee|salary|manager_salary", [["Kim",95,90]]),
        "The join identifies the correct manager before the comparison. Sam earns exactly as much as Kim, so the strict comparison excludes Sam."
      )
    ),
    lesson("unique-pairs", "Self Joins and Unique Pairs", "Standard", [1016],
      "Compare peers in the same group and return each unordered pair exactly once.",
      [
        table("Quick reference", "SQL|What it does", [["a.team = b.team","Pair each player with teammates, including themselves."],["a.id <> b.id","Exclude self-pairs but keep both directions."],["a.id < b.id","Keep one direction per pair of distinct players."]]),
        "Compare unique, non-NULL IDs. Two players can have the same name. Use the smaller-ID rule only when reversing a pair leaves its meaning unchanged."
      ],
      example("Pair teammates once", "List pairs from the same team, smaller ID first. Players may share a name.",
        table("players", "id|name|team", [[1,"Kai","A"],[2,"Lee","A"],[3,"Kai","A"],[4,"Jo","B"]]),
        sql(`SELECT a.id AS first_id, b.id AS second_id
FROM players AS a
JOIN players AS b ON a.team = b.team AND a.id < b.id
ORDER BY a.id, b.id;`),
        table("Test each same-team pair", "a.id|b.id|a.id <> b.id|a.id < b.id", [[1,1,false,false],[1,2,true,true],[1,3,true,true],[2,1,true,false],[2,2,false,false],[2,3,true,true],[3,1,true,false],[3,2,true,false],[3,3,false,false],[4,4,false,false]]),
        table("Result", "first_id|second_id", [[1,2],[1,3],[2,3]]),
        "Players 1 and 3 have the same name. Comparing names would lose that pair. The ID comparison keeps it."
      )
    ),
    lesson("intervals", "Non-Equi Joins and Half-Open Intervals", "Essential", [1060],
      "Match each event to the price, location or status in effect at that instant.",
      [
        table("Quick reference", "SQL|What it does", [["s.sku = p.sku","Match the product."],["s.sold_on >= p.valid_from","Include the first day of the price version."],["s.sold_on < p.valid_to OR p.valid_to IS NULL","Exclude the end date and accept open-ended versions."]]),
        input("versions", "version|starts_at|ends_at", [["A","10:00","11:00"],["B","11:00","12:00"]]),
        table("Match an event to a version", "event_at|event_at >= starts_at AND event_at < ends_at|event_at BETWEEN starts_at AND ends_at", [["10:00","A","A"],["10:59","A","A"],["11:00","B","A and B"]]),
        "If the next version starts at 11:00, an event at 11:00 belongs to that version alone. BETWEEN includes both endpoints and would match both adjacent versions."
      ],
      example("Price at the time of sale", "Find the price in effect for each sale. A NULL end means the price is still valid. Keep sales with no known price.",
        table("sales", "id|sku|sold_on", [[1,"A","2026-05-31"],[2,"A","2026-06-01"],[3,"B","2026-06-01"]]),
        table("prices", "sku|valid_from|valid_to|price", [["A","2026-05-01","2026-06-01",12],["A","2026-06-01",null,15]]),
        sql(`SELECT s.id, p.price
FROM sales AS s
LEFT JOIN prices AS p
  ON s.sku = p.sku
 AND s.sold_on >= p.valid_from
 AND (s.sold_on < p.valid_to OR p.valid_to IS NULL)
ORDER BY s.id;`),
        table("Which version matches?", "sale|First price|Second price", [[1,"In range","Too early"],[2,"Already ended","Starts that day"],[3,"Different SKU","Different SKU"]]),
        table("Result", "id|price", [[1,12],[2,15],[3,null]]),
        "The time conditions stay in ON so sale 3 survives. Overlapping price versions for one SKU could still duplicate a sale."
      )
    ),
    lesson("overlapping-intervals", "Overlapping Intervals", "Standard", [1018],
      "Detect conflicts between two time ranges and return each matching pair once.",
      [
        table("Tests for half-open ranges", "Required condition|What it rules out", [["a.starts_at < b.ends_at","B finishes at or before the start of A."],["b.starts_at < a.ends_at","A finishes at or before the start of B."]]),
        "A booking includes its start and excludes its end. Two bookings overlap if they share time for a positive duration. Touching at one endpoint does not count.",
        input("Booking A", "starts_at|ends_at", [["10:00","11:00"]]),
        table("Compare each booking with A", "b.starts_at|b.ends_at|Overlap?|Shared time", [["09:00","10:00","No","Touches the start of A"],["09:45","10:15","Yes","10:00 to 10:15"],["10:20","10:40","Yes","10:20 to 10:40"],["11:00","12:00","No","Touches the end of A"]]),
        "For two nonempty ranges to overlap, A must start before B ends, and B must start before A ends. Combine these two strict comparisons with AND.",
        "If NULL means an end is open, allow that comparison to pass with IS NULL. Keep each OR inside parentheses so the other conditions still apply."
      ],
      example("Find conflicting reservations", "Return each pair of overlapping bookings for the same resource once. Each booking has a positive duration or an open end.",
        table("bookings", "id|resource_id|starts_at|ends_at", [[1,7,"10:00","11:00"],[2,7,"09:45","10:15"],[3,7,"11:00","12:00"],[4,7,"10:30",null]]),
        "Match bookings for the same resource with a self join. The condition a.id < b.id excludes self-matches and keeps just one of (1, 2) and (2, 1).",
        sql(`SELECT a.id AS first_id, b.id AS second_id
FROM bookings AS a JOIN bookings AS b
  ON a.resource_id = b.resource_id AND a.id < b.id
 AND (b.ends_at IS NULL OR a.starts_at < b.ends_at)
 AND (a.ends_at IS NULL OR b.starts_at < a.ends_at)
ORDER BY a.id, b.id;`),
        table("Candidate pairs after a.id < b.id", "a.id|b.id|Overlap?", [[1,2,true],[1,3,false],[1,4,true],[2,3,false],[2,4,false],[3,4,true]]),
        table("Result", "first_id|second_id", [[1,2],[1,4],[3,4]]),
        "Bookings 1 and 3 touch at 11:00 and share no time. Booking 4 starts at 10:30 and remains open, so it overlaps both."
      )
    ),
    lesson("cross-join", "CROSS JOIN and Missing Combinations", "Standard", [1017],
      "Build the rows a report expects before looking for absent facts.",
      [
        table("Quick reference", "SQL|What it does", [["CROSS JOIN","Generate every combination of sites and shifts."],["LEFT JOIN","Look for matching check-ins without losing empty combinations."],["WHERE c.site IS NULL","Keep combinations that have no check-in."]]),
        table("Predict output size before a match", "Input sizes|Rows before matching", [["2 sites × 3 shifts",6],["2 sites × 0 shifts",0],["2 sites × 3 shifts × 7 days",42]])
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
        table("Expected pairs and check-in status", "site|shift|has check-in", [[1,"am",true],[1,"pm",false],[2,"am",false],[2,"pm",true]]),
        table("LEFT JOIN before WHERE", "s.site|t.shift|c.site|c.shift", [[1,"am",1,"am"],[1,"am",1,"am"],[1,"pm",null,null],[2,"am",null,null],[2,"pm",2,"pm"]]),
        table("Result", "site|shift", [[1,"pm"],[2,"am"]]),
        "Four expected combinations minus two distinct observed pairs leaves two gaps. Subtracting three check-in rows would give the wrong count."
      )
    ),
    lesson("full-join", "FULL OUTER JOIN and Reconciliation", "Essential", [1035,53],
      "Separate missing keys from changed measures on either side of a load.",
      [
        table("Quick reference", "SQL|What it does", [["FULL JOIN","Keep matched rows and unmatched rows from both tables."],["e.sku IS NULL","Only the loaded table has this key. The row is extra."],["l.sku IS NULL","Only the expected table has this key. The row is missing."],["e.units IS DISTINCT FROM l.units","Detect unequal quantities even when one is NULL."]]),
        "Both tables must have one row per non-NULL key for this comparison. COALESCE(e.sku, l.sku) returns the available key."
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
        "What if you remove WHERE? The first four columns below show the values from the FULL JOIN. The query returns only the last two columns. COALESCE picks the available SKU, and CASE assigns the issue.",
        table("Without WHERE · joined values and calculated columns", "e.sku|e.units|l.sku|l.units|sku (COALESCE)|issue (CASE)", [["A",0,null,null,"A","missing"],["B",null,"B",0,"B","changed"],["C",8,"C",8,"C","changed"],[null,null,"D",3,"D","extra"]]),
        "Why does C say 'changed'? CASE checks only whether a key is missing. Both keys exist for B and C, so both reach ELSE 'changed'. Only WHERE compares the units.",
        table("Output without WHERE", "sku|issue", [["A","missing"],["B","changed"],["C","changed"],["D","extra"]]),
        table("Output with WHERE", "sku|issue", [["A","missing"],["B","changed"],["D","extra"]]),
        "With WHERE, C drops out because 8 equals 8. B stays because NULL IS DISTINCT FROM 0 is true. A and D stay because each is missing a key on one side."
      )
    )
  ]),
  chapter("aggregation", "Aggregations, GROUP BY, and HAVING", "Define reporting grain and compute counts, ratios, and distributions.", [
    lesson("groups", "GROUP BY and Output Grain", "Essential", [1036],
      "Decide what one row represents before calculating any totals.",
      [
        table("Quick reference", "SQL|What it does", [["GROUP BY store","One row per store."],["GROUP BY store, item","One row per distinct store and item pair."],["GROUP BY id","One row per ID. A unique ID keeps each record separate."]]),
        "Grain means what one result row represents. GROUP BY combines all rows with the same grouping key into one output group. NULL keys group together.",
        "Use the grouping keys as labels. An aggregate function reads values within a group and returns one value for that group.",
        "PostgreSQL accepts GROUP BY 1 for the first selected expression and allows a simple output alias as a grouping key. Explicit input expressions avoid name conflicts."
      ],
      example("List the combinations sold", "Which items were sold in each store?",
        input("purchases", "id|store|item", [[1,"East","Tea"],[2,"East","Tea"],[3,"East","Rice"]]),
        sql(`SELECT store, item
FROM purchases
GROUP BY store, item
ORDER BY store, item;`),
        table("Collect purchase IDs by the two grouping keys", "store|item|Source IDs", [["East","Rice","3"],["East","Tea","1, 2"]]),
        table("Result", "store|item", [["East","Rice"],["East","Tea"]]),
        "SELECT DISTINCT store, item gives the same pairs here. Grouping also lets us calculate one value per group in the next lesson.",
        recap("How the key changes the result", "Group by|Groups|Output rows", [["GROUP BY store","East",1],["GROUP BY store, item","East / Rice and East / Tea",2],["GROUP BY id","1, 2 and 3",3]])
      )
    ),
    lesson("count", "COUNT(*), COUNT(column) and COUNT(DISTINCT column)", "Essential", [1011,1012],
      "Count rows, known values or unique people, with and without groups.",
      [
        table("Three ways to count", "SQL expression|What it counts", [["COUNT(*)","Every row, even when member is NULL."],["COUNT(member)","Every non-NULL member ID, including repeats."],["COUNT(DISTINCT member)","Each non-NULL member ID once."]]),
        "GROUP BY applies the same counting rules separately to each group."
      ],
      example("One total for the whole table", "Each row records a visit. A NULL member means the visitor was unidentified. Count all visits, identified visits and distinct members.",
        table("visits", "room|member", [["A",7],["A",7],["B",null],["B",8]]),
        sql(`SELECT COUNT(*) AS visits,
       COUNT(member) AS identified,
       COUNT(DISTINCT member) AS people
FROM visits;`),
        table("Which visits contribute?", "room|member|COUNT(*)|COUNT(member)|COUNT(DISTINCT member)", [["A",7,1,1,"Include 7"],["A",7,1,1,"Already counted"],["B",null,1,0,"Skip NULL"],["B",8,1,1,"Include 8"]]),
        table("Result", "visits|identified|people", [[4,3,2]]),
        recap("Read the three results", "SQL expression|Question|Calculation|Result", [["COUNT(*)","How many visits?","1 + 1 + 1 + 1",4],["COUNT(member)","How many identified visits?","1 + 1 + 0 + 1",3],["COUNT(DISTINCT member)","How many different members?","IDs 7 and 8",2]])
      ),
      example("One total per room", "Count the same visits separately by room.",
        table("visits", "room|member", [["A",7],["A",7],["B",null],["B",8]]),
        sql(`SELECT room, COUNT(*) AS visits,
       COUNT(member) AS identified,
       COUNT(DISTINCT member) AS people
FROM visits GROUP BY room ORDER BY room;`),
        table("Group the visits before counting", "room|Rows|Known IDs|Distinct known IDs", [["A",2,"7, 7","7"],["B",2,"8","8"]]),
        table("Result", "room|visits|identified|people", [["A",2,2,1],["B",2,1,1]]),
        "Room A has two visits by the same member. Room B has one identified visit and one anonymous visit.",
        "If WHERE removes every visit, COUNT(*) still returns 0 for the whole table. With GROUP BY there are no rooms to report.",
        recap("Empty input · WHERE room = 'Z'", "Aggregate|Grouping|Rows returned|Count", [["COUNT(*)","None",1,0],["COUNT(*)","GROUP BY room",0,"No row"]])
      )
    ),
    lesson("sum", "SUM and AVG", "Essential", [1042,1037,65],
      "Compare the total with the mean and decide which values belong in the denominator.",
      [
        table("Quick reference", "SQL|What it does", [["SUM(amount)","Add all non-NULL amounts, including repeats."],["AVG(amount)","Divide the sum by the number of non-NULL amounts."],["AVG(COALESCE(amount, 0))","Replace each missing amount with zero before averaging."]]),
        "If every amount in a group is NULL, both functions return NULL. COALESCE(amount, 0) changes the input by treating each missing amount as zero."
      ],
      example("SUM by account", "Add the recorded amounts in each group.",
        table("movements", "account|amount", [["A",8],["A",8],["A",-4],["A",0],["A",null],["B",null]]),
        sql(`SELECT account, SUM(amount) AS total
FROM movements
GROUP BY account
ORDER BY account;`),
        table("Amounts contributing to SUM", "account|Known amounts|Calculation", [["A",4,"8 + 8 − 4 + 0"],["B",0,"No known amount"]]),
        table("Result", "account|total", [["A",12],["B",null]]),
        "A refund reduces the total. A group with only missing amounts has no total."
      ),
      example("Mean per recorded movement", "Compare the average recorded amount with the average if missing amounts count as zero.",
        table("movements", "account|amount", [["A",8],["A",8],["A",-4],["A",0],["A",null],["B",null]]),
        sql(`SELECT account, COUNT(amount) AS recorded,
       ROUND(AVG(amount), 2) AS observed_mean,
       ROUND(AVG(COALESCE(amount, 0)), 2) AS filled_mean
FROM movements GROUP BY account ORDER BY account;`),
        table("Compare the two denominators", "account|Recorded amounts|After COALESCE|Recorded mean|Filled mean", [["A",4,5,"12 / 4","12 / 5"],["B",0,1,"No known values","0 / 1"]]),
        table("Result", "account|recorded|observed_mean|filled_mean", [["A",4,3,2.4],["B",0,null,0]]),
        "The second calculation makes a business assumption about the missing data.",
        recap("How account A contributes to each calculation", "Expression|Meaning|Result", [["SUM(amount)","Add all known values, including repeated amounts. 8 + 8 − 4 + 0",12],["AVG(amount)","Divide the total by the count of known values. 12 / 4",3],["AVG(COALESCE(amount, 0))","Replace missing values first. Now the divisor is 5.",2.4]])
      )
    ),
    lesson("min", "MIN and MAX", "Essential", [1038,64,1044],
      "Return the smallest and largest known values, including date boundaries.",
      [
        table("Quick reference", "SQL|What it does", [["MIN(value)","Return the smallest known value."],["MAX(value)","Return the largest known value."],["MAX(value) - MIN(value)","Calculate the range for numeric values."]]),
        "Do the earliest date and the first zone alphabetically come from the same shipment? Compare the two rows one column at a time.",
        input("shipments", "ship_date|zone|rating", [["2025-03-08","A",null],["2025-03-03","Z",null]]),
        sql(`SELECT MIN(ship_date) AS earliest,
       MAX(ship_date) AS latest,
       MIN(zone) AS min_zone,
       MAX(zone) AS max_zone,
       MIN(rating) AS min_rating,
       MAX(rating) AS max_rating
FROM shipments;`),
        table("Result", "earliest|latest|min_zone|max_zone|min_rating|max_rating", [["2025-03-03","2025-03-08","A","Z",null,null]]),
        "March 3 comes from the second row. Zone A comes from the first. MIN and MAX ignore NULL, so with no recorded ratings, both return NULL for rating.",
        "Neither function selects a whole row. The columns of the row containing an extreme value require a separate matching step."
      ],
      example("Minimum and maximum", "Find the lowest and highest reading per sensor.",
        table("readings", "sensor|value", [["A",3],["A",8],["A",8],["B",null]]),
        sql(`SELECT sensor, MIN(value) AS lowest, MAX(value) AS highest
FROM readings GROUP BY sensor ORDER BY sensor;`),
        table("Known values per sensor", "sensor|Non-NULL readings|Known count", [["A","3, 8, 8",3],["B","None",0]]),
        table("Result", "sensor|lowest|highest", [["A",3,8],["B",null,null]]),
        "MAX returns the value 8. It does not identify which row produced it.",
        recap("Range of sensor A", "Expression|Meaning|Result", [["MIN(value)","Compare known values and return the smallest.",3],["MAX(value)","Return the largest. Tied values give one answer.",8],["MAX(value) - MIN(value)","Distance between the endpoints.",5]])
      ),
      example("First and last visit", "How many days separate the first and last known visit for each person?",
        table("visits", "person|day", [["A","2025-05-01"],["A","2025-05-04"],["B","2025-05-02"]]),
        sql(`SELECT person, MIN(day) AS first_day, MAX(day) AS last_day,
       MAX(day) - MIN(day) AS span_days
FROM visits GROUP BY person ORDER BY person;`),
        table("Subtract the earliest date from the latest", "person|MAX(day) − MIN(day)", [["A","May 4 − May 1"],["B","May 2 − May 2"]]),
        table("Result", "person|first_day|last_day|span_days", [["A","2025-05-01","2025-05-04",3],["B","2025-05-02","2025-05-02",0]])
      )
    ),
    lesson("totals", "Grouping by Expressions and Combining Aggregates", "Essential", [1013,1028],
      "Choose the time period and calculate multiple measures at that grain.",
      [
        table("Quick reference", "SQL|What it does", [["GROUP BY DATE_TRUNC('month', day)","Form a separate group for each calendar month and year."],["COUNT(*) and COUNT(x)","Compare total rows with known measurements."],["SUM, AVG, MIN, MAX","Calculate four summaries over the same group."]]),
        "SUM, AVG, MIN and MAX skip NULL inputs and return NULL if there are no known values. A missing value is different from a measured zero."
      ],
      example("Group by a month", "Combine sales across different days of the same month.",
        table("daily_sales", "day|amount", [["2025-01-01",5],["2025-01-20",7],["2025-02-01",9]]),
        sql(`SELECT DATE_TRUNC('month', day)::date AS month_start,
       SUM(amount) AS total
FROM daily_sales
GROUP BY DATE_TRUNC('month', day)::date
ORDER BY month_start;`),
        table("DATE_TRUNC('month', day)::date before grouping", "day|month_start|amount", [["2025-01-01","2025-01-01",5],["2025-01-20","2025-01-01",7],["2025-02-01","2025-02-01",9]]),
        table("Result", "month_start|total", [["2025-01-01",12],["2025-02-01",9]])
      ),
      example("One row per test batch", "How does a batch with some known readings compare with a batch containing only NULL?",
        table("tests", "batch|reading", [["A",0],["A",6],["A",6],["A",null],["B",null]]),
        sql(`SELECT batch, COUNT(*) AS rows_seen, COUNT(reading) AS known,
       SUM(reading) AS total, AVG(reading) AS mean,
       MIN(reading) AS low, MAX(reading) AS high
FROM tests GROUP BY batch ORDER BY batch;`),
        table("Inputs to the numeric aggregates", "batch|Non-NULL readings|NULL rows", [["A","0, 6, 6",1],["B","None",1]]),
        table("Result", "batch|rows_seen|known|total|mean|low|high", [["A",4,3,12,4,0,6],["B",1,0,null,null,null,null]]),
        recap("How the four aggregates read batch A", "SQL expression|Calculation|Result", [["SUM(reading)","0 + 6 + 6",12],["AVG(reading)","12 / 3",4],["MIN(reading)","Smallest known reading",0],["MAX(reading)","Largest known reading",6]])
      )
    ),
    lesson("having", "WHERE, GROUP BY and HAVING", "Essential", [1014,1030,2],
      "Filter individual rows before grouping and group totals afterward.",
      [
        table("Quick reference", "SQL|What it does", [["WHERE","Filter individual orders before grouping."],["GROUP BY","Combine the remaining orders by key."],["HAVING","Filter complete groups using their totals or counts."]]),
        "A group count does not exist during WHERE. Repeat its aggregate expression in HAVING. You may use its output alias in ORDER BY.",
        "For a requirement such as “both A and B,” first restrict rows to those two labels. A group with two distinct labels then has both, even if A repeats."
      ],
      example("Find customers with at least two paid orders", "Count paid orders by customer. Return only customers whose paid count is two or greater.",
        table("orders", "customer_id|order_id|status", [[1,10,"paid"],[1,11,"paid"],[2,12,"pending"],[3,13,"paid"]]),
        sql(`SELECT customer_id, COUNT(*) AS paid_count
FROM orders
WHERE status = 'paid'
GROUP BY customer_id
HAVING COUNT(*) >= 2;`),
        table("Orders after WHERE", "customer_id|order_id|status", [[1,10,"paid"],[1,11,"paid"],[3,13,"paid"]]),
        table("Groups before HAVING", "customer_id|paid_count", [[1,2],[3,1]]),
        table("Result", "customer_id|paid_count", [[1,2]]),
        "Customer 2 disappears at WHERE because its only order is pending. Customer 3 reaches GROUP BY and disappears at HAVING with one paid order. Customer 1 survives both tests.",
        recap("Which rows survive?", "Stage|What it filters|Example", [["WHERE","Individual orders","status = 'paid'"],["GROUP BY","Forms groups","customer_id"],["HAVING","Completed groups","COUNT(*) >= 2"]])
      ),
      example("Require both channels", "Which shop recorded both web and desk orders?",
        table("orders", "shop|channel", [["A","web"],["A","web"],["B","web"],["B","desk"],["A","phone"]]),
        sql(`SELECT shop FROM orders
WHERE channel IN ('web', 'desk')
GROUP BY shop HAVING COUNT(DISTINCT channel) = 2
ORDER BY shop;`),
        table("Orders after WHERE", "shop|channel", [["A","web"],["A","web"],["B","web"],["B","desk"]]),
        table("Eligible channel counts", "shop|rows|distinct channels", [["A",2,1],["B",2,2]]),
        table("Result", "shop", [["B"]])
      )
    ),
    lesson("count-join", "Counting Matches after LEFT JOIN", "Essential", [1019],
      "Return zero when a parent has no child rows.",
      [
        table("Quick reference", "SQL|What it does", [["COUNT(*)","Count every joined row, including placeholders."],["COUNT(v.id)","Count actual visits when every visit has an ID."],["COUNT(v.student)","Count visits that identify the student."],["COUNT(DISTINCT v.student)","Count different known students."]]),
        "A LEFT JOIN adds one row with NULL visit fields for each class without visits."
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
        "Student 7 checked in twice. The anonymous visit counts toward visits alone among the three right-side measures. Class 2 has one placeholder row with every right-side field NULL.",
        recap("Which column should you count?", "SQL expression|Counts|Class 1|Class 2", [["COUNT(*)","Joined rows, including placeholders",3,1],["COUNT(v.id)","Actual visits",3,0],["COUNT(v.student)","Visits with a known student",2,0],["COUNT(DISTINCT v.student)","Different known students",1,0]])
      )
    ),
    lesson("with-basics", "WITH and Common Table Expressions", "Essential", [1033],
      "Use a named intermediate result and filter or summarize it in the next step.",
      [
        table("Quick reference", "SQL|What it does", [["WITH totals AS (...)","Give a query result a name for this statement."],["FROM totals","Read that result like a table."],["WHERE sold >= 50","Filter the total computed inside the CTE."]]),
        "Give every calculated column an alias. A following SELECT reads those names just like columns in a table. The name expires when the statement ends.",
        "SELECT *, units * 2 AS doubled keeps the input columns and adds a calculation. Separate multiple named results with commas under one WITH."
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
        "Here sold is an input column of the outer query. The same filter inside the grouped query would use HAVING SUM(units) >= 50.",
        recap("Two stages", "SQL stage|What a row represents", [["SUM(units) GROUP BY shop","One total per shop"],["WHERE sold >= 50","One row per qualifying shop"]])
      ),
      example("Count the groups", "How many shops reached 50 units?",
        table("sales", "shop|units", [["A",20],["A",35],["B",40]]),
        sql(`WITH totals AS (
    SELECT shop, SUM(units) AS sold
    FROM sales GROUP BY shop
)
SELECT COUNT(*) AS shops FROM totals WHERE sold >= 50;`),
        table("totals", "shop|sold", [["A",55],["B",40]]),
        table("Result", "shops", [[1]])
      )
    ),
    lesson("two-stage", "Two-Stage Aggregation and Histograms", "Essential", [1,16],
      "Change the unit of analysis from events to entities and then to frequency buckets.",
      [
        table("Quick reference", "SQL|What it does", [["GROUP BY agent","Count cases for each agent."],["GROUP BY cases","Count agents who have the same number of cases."]]),
        "A histogram counts how often each value occurs. The first query counts cases, and the second counts agents.",
        "To include agents with zero cases, start with the roster and count matching case IDs after a LEFT JOIN."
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
        recap("Two levels of counting", "SQL expression|Grouping key|One row per", [["COUNT(*) AS cases","GROUP BY agent","Agent"],["COUNT(*) AS agents","GROUP BY cases","Observed workload"]]),
        "To include agents with no cases, start with the roster and count matched case IDs after a LEFT JOIN."
      )
    ),
    lesson("ratios", "FILTER, CASE, and Conditional Aggregation", "Essential", [5,12,14],
      "Compute several metrics from one group and combine rates at the correct grain.",
      [
        table("Quick reference", "SQL|What it does", [["WHERE condition","Restrict the input to every aggregate."],["COUNT(*) FILTER (WHERE condition)","Count only matching rows in this calculation."],["SUM(CASE WHEN ... THEN ... ELSE ... END)","Choose the amount each row contributes."]]),
        "Write aggregate(...) FILTER (WHERE condition). Rows where the condition is false or unknown do not contribute to that aggregate.",
        "When no rows match a filter, COUNT returns 0 and SUM returns NULL. Use COALESCE if the report requires a zero total.",
        "For a rate, divide the two counts as decimals and decide how to report a zero denominator.",
        "To express a fraction as a percentage, multiply by 100.0 before dividing. A condition in HAVING can remove groups whose denominator is zero."
      ],
      example("Signed movements", "Find the net amount and the number of refunds.",
        table("ledger", "kind|amount", [["sale",10],["refund",3],["sale",7]]),
        sql(`SELECT SUM(CASE WHEN kind = 'refund' THEN -amount
                ELSE amount END) AS net,
       COUNT(*) FILTER (WHERE kind = 'refund') AS refunds
FROM ledger;`),
        table("Contributions before aggregation", "kind|amount|CASE amount|Matches refund filter?", [["sale",10,10,false],["refund",3,-3,true],["sale",7,7,false]]),
        table("Result", "net|refunds", [[14,1]]),
        recap("Count sales", "Expression|Meaning|Result", [["COUNT(*)","Every entry",3],["COUNT(*) FILTER (WHERE kind = 'sale')","Only sales",2],["SUM(CASE WHEN kind = 'sale' THEN 1 ELSE 0 END)","Add one for each sale",2]])
      ),
      example("Compute sales per view for each store", "Keep stores that appear in the event table, including those with sales and zero views.",
        table("events", "store_id|kind", [[1,"sale"],[1,"sale"],[1,"view"],[1,"view"],[1,"view"],[1,"view"],[1,"view"],[1,"view"],[1,"view"],[1,"view"],[2,"view"],[2,"view"],[2,"view"],[2,"view"],[3,"sale"]]),
        sql(`WITH counts AS (
    SELECT store_id,
           COUNT(*) FILTER (WHERE kind = 'sale') AS sales,
           COUNT(*) FILTER (WHERE kind = 'view') AS views
    FROM events GROUP BY store_id
)
SELECT store_id, sales::numeric / NULLIF(views, 0) AS sales_per_view
FROM counts ORDER BY store_id;`),
        table("counts", "store_id|sales|views", [[1,2,8],[2,0,4],[3,1,0]]),
        table("Result", "store_id|sales_per_view", [[1,0.25],[2,0],[3,null]]),
        "Store 2 has a measured rate of zero. Store 3 has no valid denominator. Confirm which sales are eligible before combining rates across stores."
      )
    ),
    lesson("pivot", "Conditional Pivot with MIN, MAX and FILTER", "Standard", [80],
      "Turn category rows into fixed columns and handle duplicate categories deliberately.",
      [
        table("Quick reference", "SQL|What it does", [["GROUP BY acct","Return one row per account."],["MAX(value) FILTER (WHERE kind = 'email')","Select the largest email value in each account."],["MAX(CASE WHEN kind = 'phone' THEN value END)","Select the largest phone value. Other kinds contribute NULL."]]),
        "A pivot turns values from one column into separate output columns. Group by the entity and isolate one category per calculation.",
        input("contacts", "role|address", [["billing","A"],["billing","B"]]),
        table("Which address does each expression return?", "Expression|Meaning|Result", [["MIN(address) FILTER (WHERE role = 'billing')","First in sort order","A"],["MAX(address) FILTER (WHERE role = 'billing')","Last in sort order","B"],["MAX(CASE WHEN role = 'support' THEN address END)","No matching value",null]]),
        "If a role can repeat, specify the selection rule. Keep all roles in the input to preserve entities with no requested role.",
        table("Read the calculation in two stages", "Stage|billing value|support value", [["First billing row","A",null],["Second billing row","B",null],["Smallest known value","A",null]])
      ],
      example("Reshape contact channels", "Return one row per account with separate email and phone columns. Each channel occurs at most once per account.",
        table("contacts", "acct|kind|value", [[1,"phone","555"],[1,"email","a@example.org"],[2,"phone","999"]]),
        sql(`SELECT acct,
       MAX(value) FILTER (WHERE kind = 'email') AS email,
       MAX(CASE WHEN kind = 'phone' THEN value END) AS phone
FROM contacts GROUP BY acct ORDER BY acct;`),
        table("Values reaching the two aggregates", "acct|Email input|Phone input", [[1,null,"555"],[1,"a@example.org",null],[2,null,"999"]]),
        table("Result", "acct|email|phone", [[1,"a@example.org","555"],[2,null,"999"]]),
        "The two columns demonstrate equivalent filtering styles. No email qualifies for account 2, so MAX receives no known value. For amounts that should accumulate, use SUM instead."
      )
    ),
    lesson("weighted", "Weighted Averages and Ratio of Sums", "Essential", [18,86],
      "Recover an overall rate from group rates with different denominators.",
      [
        table("Quick reference", "SQL|What it does", [["AVG(rate)","Give each group equal weight."],["SUM(successes)::numeric / NULLIF(SUM(trials), 0)","Give each trial equal weight."],["SUM(x * weight)::numeric / NULLIF(SUM(weight), 0)","Give each value its stated weight. Guard a zero total weight with NULLIF."]]),
        "A weight states how many observations a value represents. A simple mean gives each group one vote. A pooled rate gives each underlying observation one vote.",
        input("Group totals", "group_id|successes|trials", [["A",1,2],["B",9,10]]),
        table("Equal weight per group or per trial?", "SQL expression|Question|Calculation|Result", [["AVG(successes::numeric / trials)","Mean group rate","(0.5 + 0.9) / 2","70%"],["SUM(successes)::numeric / SUM(trials)","Overall success rate","(1 + 9) / (2 + 10)","83.33%"]]),
        "For value-frequency pairs use SUM(value * frequency) / SUM(frequency). Cast before division and guard a zero total weight.",
        table("From value frequencies to an average", "Value|Frequency|Value × frequency", [[2,3,6],[8,1,8],["Weighted mean",4,"14 / 4 = 3.5"]])
      ],
      example("Fleet-wide failure percentage", "Combine depot failure percentages, ignoring depots with unknown rates or nonpositive volumes.",
        table("depots", "depot|volume|pct", [["A",10,50],["B",90,10],["C",100,null]]),
        sql(`SELECT AVG(pct) AS mean_depot_pct,
       SUM(volume * pct)::numeric / NULLIF(SUM(volume), 0) AS item_pct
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
        table("Quick reference", "SQL|What it does", [["JOIN then SUM","Repeated matches can count the same amount several times."],["GROUP BY order_id then JOIN","Reduce each detail table to one row per order first."],["LEFT JOIN and COALESCE","Keep orders with no details and show zero when appropriate."]]),
        "Define both totals in one WITH clause by separating the named queries with a comma."
      ],
      example("Compute units and payments per order", "Return total units and payments for every order, including orders without detail rows.",
        table("orders", "order_id", [[10],[11]]),
        table("items", "order_id|line_id|quantity", [[10,1,2],[10,2,1]]),
        table("payments", "order_id|payment_id|amount", [[10,41,60],[10,42,40]]),
        sql(`SELECT order_id, line_id, quantity, payment_id, amount
FROM items JOIN payments USING (order_id)
ORDER BY order_id, line_id, payment_id;`),
        table("Raw join · each detail appears twice", "order_id|line_id|quantity|payment_id|amount", [[10,1,2,41,60],[10,1,2,42,40],[10,2,1,41,60],[10,2,1,42,40]]),
        table("Summing the raw join double-counts both measures", "order_id|SUM(quantity)|SUM(amount)", [[10,6,200]]),
        "Aggregate each detail table by order before joining to orders.",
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
        table("item_totals", "order_id|units", [[10,3]]),
        table("payment_totals", "order_id|paid", [[10,100]]),
        table("Output at order grain", "order_id|units|paid", [[10,3,100],[11,0,0]]),
        recap("Compare totals for order 10", "Method|Rows for order 10|Units|Paid", [["JOIN before SUM",4,6,200],["SUM before JOIN",1,3,100]])
      )
    ),
    lesson("distributions", "PERCENTILE_CONT and PERCENTILE_DISC", "Standard", [1020],
      "Compare an interpolated median with a value observed in the data.",
      [
        table("Quick reference", "SQL|What it does", [["PERCENTILE_CONT(p)","Interpolate between neighboring values when needed."],["PERCENTILE_DISC(p)","Pick the first observed value whose cumulative share reaches p."],["WITHIN GROUP (ORDER BY minutes)","Order the known measurements for either calculation."]]),
        "Use a fraction from 0 to 1. The median is the 50th percentile, so p = 0.5."
      ],
      example("Median of raw values", "Compare the interpolated midpoint to an observed value.",
        table("waits", "minutes", [[2],[4],[8],[20]]),
        sql(`SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY minutes) AS continuous,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY minutes) AS discrete
FROM waits;`),
        table("Sorted observations", "position|minutes|Cumulative share", [[1,2,"25%"],[2,4,"50%"],[3,8,"75%"],[4,20,"100%"]]),
        table("Result", "continuous|discrete", [[6,4]]),
        "The middle pair is 4 and 8. Interpolation returns 6. The discrete percentile reaches half of the observations at 4.",
        recap("Median · 50th percentile", "Expression|Meaning|Result", [["PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY minutes)","Interpolate between 4 and 8",6],["PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY minutes)","First value at or above 50% cumulative frequency",4]]),
        recap("75th percentile", "Function|Position|Value", [["PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY minutes)","1 + 0.75 × (4 − 1) = 3.25","8 + 0.25 × (20 − 8) = 11"],["PERCENTILE_DISC(0.75) WITHIN GROUP (ORDER BY minutes)","First position reaching 75% is 3",8]])
      )
    ),
    lesson("subtotals", "GROUPING SETS, ROLLUP, and CUBE", "Optional", [1050,133],
      "Build detail rows and subtotals together without confusing a missing label with a total.",
      [
        table("Region r and channel c", "Expression|Grouping keys", [["GROUPING SETS ((r), (c))","r and c separately"],["ROLLUP(r, c)","Drop keys from right to left. (r, c), (r), ()"],["CUBE(r, c)","All combinations. (r, c), (r), (c), ()"],["GROUPING(c)","Read a flag for one grouping key. 0 if included, 1 if omitted."]]),
        "A grouping set is a list of keys for one summary. GROUPING SETS runs several such summaries over the same input. Empty parentheses request one grand total.",
        "A NULL channel could be missing in the source or omitted by a subtotal. GROUPING tells you which.",
        table("What does GROUPING(c) return?", "Source of the displayed NULL|GROUPING(c)", [["An actual missing channel within a group",0],["A total where channel is omitted",1]])
      ],
      example("Channel totals with unknown sources", "Return channel totals and a grand total, keeping unknown sources separate.",
        table("sales", "channel|amount", [["web",7],["web",3],[null,2]]),
        sql(`SELECT channel, GROUPING(channel) AS is_total, SUM(amount) AS revenue
FROM sales
GROUP BY GROUPING SETS ((channel), ())
ORDER BY is_total, channel NULLS LAST;`),
        table("Grouping levels before SUM", "Grouping set|channel|Amounts", [["(channel)","web","7 + 3"],["(channel)",null,"2"],["()",null,"7 + 3 + 2"]]),
        table("Result", "channel|is_total|revenue", [["web",0,10],[null,0,2],[null,1,12]]),
        "The unknown channel earned 2 and all channels earned 12. COALESCE(channel, 'All') would give both rows the same label. Test GROUPING first."
      ),
      example("Compare hierarchical and independent totals", "Total units for a region and city, then for the region, then overall.",
        table("shipments", "region|city|qty", [["E","A",4],["E","B",5]]),
        sql(`SELECT region, city, SUM(qty) AS units
FROM shipments GROUP BY ROLLUP(region, city)
ORDER BY region NULLS LAST, city NULLS LAST;`),
        table("Grouping sets produced by ROLLUP", "Grouping set|region|city|Quantities", [["(region, city)","E","A","4"],["(region, city)","E","B","5"],["(region)","E",null,"4 + 5"],["()",null,null,"4 + 5"]]),
        table("Result", "region|city|units", [["E","A",4],["E","B",5],["E",null,9],[null,null,9]]),
        "CUBE(region, city) would also give one row per city across all regions. ROLLUP drops keys from the right one at a time."
      )
    )
  ]),
  chapter("subqueries", "Subqueries, NULL, and Set Operations", "Compare rows with groups, test membership, and preserve missing values where they matter.", [
    lesson("derived", "Subqueries in FROM and Derived Tables", "Essential", [1057],
      "Use the rows returned by one SELECT as the input to another.",
      [
        table("Reading a derived table", "Part|Meaning", [["(SELECT ... ) AS d","Treat the inner result as a table named d."],["d.total","Read a named column from that result."],["Outer aggregate","Calculate across the summary rows."]]),
        "A subquery is a SELECT inside a larger statement. Put it in parentheses in FROM and give it an alias. The outer query can read only the columns the inner query returns.",
        "A CTE can give the same intermediate rows a name before the main SELECT."
      ],
      example("Average the daily totals", "What is the mean daily revenue across days with activity?",
        table("orders", "day|amount", [["Mon",3],["Mon",7],["Tue",2]]),
        sql(`SELECT AVG(d.total) AS daily_mean
FROM (
  SELECT day, SUM(amount) AS total
  FROM orders GROUP BY day
) AS d;`),
        table("d", "day|total", [["Mon",10],["Tue",2]]),
        table("Result", "daily_mean", [[6]]),
        "The mean of three orders is 4. The mean of the two day totals is 6."
      )
    ),
    lesson("scalar", "Scalar and Correlated Subqueries", "Essential", [1043,87],
      "Distinguish the shape of a subquery result from its dependency on an outer row.",
      [
        table("Quick reference", "SQL|What it does", [["(SELECT ...)","A scalar subquery supplies one column and at most one row. Zero rows gives NULL. Multiple rows raise an error."],["WHERE pay > (SELECT AVG(pay) ...)","Compare pay with one shared average."],["WHERE x.team_id = e.team_id","Use the outer employee’s team for a team-specific average."]]),
        "A scalar subquery returns one column and at most one row. It is correlated when it reads a value from an outer row, such as e.team_id in the second example.",
        input("scores", "points", [[8],[12]]),
        table("A one-column scalar subquery", "Subquery|Returned rows|Scalar value", [["SELECT points FROM scores WHERE points < 8",0,null],["SELECT points FROM scores WHERE points = 8",1,8],["SELECT points FROM scores",2,"Error · multiple rows"]]),
        "AVG over an entire table gives one shared benchmark. A filter on the outer team changes the benchmark for each team."
      ],
      example("A shared benchmark", "Which employees earn above the overall average?",
        table("employees", "employee_id|team_id|pay", [[1,8,90],[2,8,60],[3,9,100]]),
        sql(`SELECT employee_id FROM employees
WHERE pay > (SELECT AVG(pay) FROM employees)
ORDER BY employee_id;`),
        table("Compare each pay with the scalar average", "employee_id|pay|AVG(pay)|Above average?", [[1,90,"250 / 3 ≈ 83.33",true],[2,60,"250 / 3 ≈ 83.33",false],[3,100,"250 / 3 ≈ 83.33",true]]),
        table("Result", "employee_id", [[1],[3]]),
        "The inner average is 250 / 3. All three people use the same threshold."
      ),
      example("Compare each employee with their team average", "Return employees who earn strictly more than the mean pay of their own team, including their own pay in that mean.",
        table("employees", "employee_id|team_id|pay", [[1,8,90],[2,8,60],[3,9,100]]),
        sql(`SELECT e.employee_id
FROM employees e
WHERE e.pay > (
    SELECT AVG(x.pay) FROM employees x WHERE x.team_id = e.team_id
)
ORDER BY e.employee_id;`),
        table("Conceptual comparison before the outer WHERE", "employee_id|team_id|pay|team_average|keep", [[1,8,90,75,"yes"],[2,8,60,75,"no"],[3,9,100,100,"no"]]),
        table("Result", "employee_id", [[1]]),
        "Only employee 1 earns more than their team mean. A team of one cannot beat its own mean."
      )
    ),
    lesson("group-max", "Matching Rows to Group Extremes", "Essential", [43],
      "Match each row to its group’s extreme value while preserving ties.",
      [
        table("Quick reference", "SQL|What it does", [["GROUP BY depot","Produce one summary for each depot."],["MAX(day)","Find the latest known date within each group."],["JOIN on depot and day","Retrieve every parcel on its depot’s last day, including ties."]]),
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
        table("Match each parcel to its depot’s last known date", "depot|id|day|last_day|Match?", [[1,1,"2025-04-01","2025-04-02",false],[1,2,"2025-04-02","2025-04-02",true],[1,3,"2025-04-02","2025-04-02",true],[2,4,"2025-04-01","2025-04-01",true],[3,5,null,null,false]]),
        table("Result", "depot|id|day", [[1,2,"2025-04-02"],[1,3,"2025-04-02"],[2,4,"2025-04-01"]]),
        "Joining only on date would match parcel 1 to depot 2. Depot 3 has no known date, so its maximum is NULL and the equality cannot match.",
        recap("Join back to the right grain", "Key|What could go wrong", [["Depot alone","Also keeps earlier days."],["Day alone","A different depot might have the same day."],["Depot and day","Keeps all parcels on that depot’s last day."]])
      )
    ),
    lesson("exists", "EXISTS and NOT EXISTS", "Essential", [1032],
      "Keep each input row once when a related row exists or is absent.",
      [
        table("Quick reference", "SQL|What it does", [["EXISTS (SELECT ...)","Keep the outer row if at least one match exists."],["NOT EXISTS (SELECT ...)","Keep the outer row if no match exists."]]),
        "Multiple matches still produce a single decision per outer row. A matching row with a NULL value still exists.",
        table("What is inside EXISTS?", "Inner query result|EXISTS|Reason", [["No rows",false,"There is no match."],["One row containing NULL",true,"The row exists."],["One row containing 1",true,"The value is immaterial."]])
      ],
      example("Test for a missing match", "Which workshops have no matching booking?",
        table("workshops", "id", [[1],[2],[3]]),
        table("bookings", "workshop_id", [[2],[null]]),
        sql(`SELECT w.id
FROM workshops w
WHERE NOT EXISTS (
    SELECT 1 FROM bookings b WHERE b.workshop_id = w.id
)
ORDER BY w.id;`),
        table("Check for a booking before NOT EXISTS", "w.id|Matching bookings|EXISTS", [[1,0,false],[2,1,true],[3,0,false]]),
        "Workshops 1 and 3 survive. The NULL booking matches no workshop under ordinary equality.",
        table("Result", "id", [[1],[3]])
      )
    ),
    lesson("membership", "IN, NOT IN, ANY, and ALL", "Standard", [1021,1056],
      "Predict membership tests with NULLs and empty inputs.",
      [
        table("Comparison rules", "Syntax|Equivalent test", [["v IN (q)","v = ANY (q)"],["v NOT IN (q)","v <> ALL (q)"],["v > ANY (q)","Compare with each value using OR."],["v > ALL (q)","Compare with each value using AND."]]),
        "The right side of IN can be a subquery returning one column. NOT IN negates the comparison. ANY accepts a single true comparison. ALL requires every comparison to be true.",
        "For an empty set, ANY is false and ALL is true. WHERE keeps only true. Use NOT EXISTS for a missing match when the list may contain NULL."
      ],
      example("Blocked accounts", "Which account IDs survive when the block list includes a missing ID?",
        table("accounts", "id", [[1],[2],[3]]),
        table("blocked", "id", [[2],[null]]),
        sql(`SELECT a.id, a.id IN (SELECT id FROM blocked) AS listed,
       a.id NOT IN (SELECT id FROM blocked) AS via_not_in,
       NOT EXISTS (SELECT 1 FROM blocked b WHERE b.id = a.id) AS via_anti
FROM accounts a ORDER BY a.id;`),
        table("Compare each account with both blocked values", "a.id|a.id = 2|a.id = NULL|Any true match?", [[1,false,"Unknown",false],[2,true,"Unknown",true],[3,false,"Unknown",false]]),
        table("Result", "id|listed|via_not_in|via_anti", [[1,null,null,true],[2,true,false,false],[3,null,null,true]]),
        "For account 1, “1 <> 2 AND 1 <> NULL” is UNKNOWN. A WHERE clause using NOT IN would return no rows. The anti-join keeps 1 and 3.",
        recap("Compare account 3 with blocked IDs · q is SELECT id FROM blocked", "Expression|Meaning|Result", [["3 IN (q)","3 = ANY (q)","Unknown"],["3 NOT IN (q)","3 <> ALL (q)","Unknown"],["3 > ANY (q)","3 > 2 is true","True"],["3 > ALL (q)","The second comparison is unknown","Unknown"]])
      ),
      example("Compare with a list of thresholds", "For a score of 7, does it exceed any threshold? Does it exceed all of them?",
        table("limits", "threshold", [[4],[8]]),
        sql(`SELECT 7 > ANY (SELECT threshold FROM limits) AS above_any,
       7 > ALL (SELECT threshold FROM limits) AS above_all;`),
        table("Individual comparisons before ANY and ALL", "threshold|7 > threshold", [[4,true],[8,false]]),
        table("Result", "above_any|above_all", [[true,false]])
      )
    ),
    lesson("division", "Relational Division with Double NOT EXISTS", "Standard", [35],
      "Translate “has every required item” into a test for a missing match.",
      [
        table("Quick reference", "SQL|What it does", [["NOT EXISTS (matching pass)","Find a required check the build missed."],["NOT EXISTS (missing check)","Keep the build only when it missed nothing."]]),
        "If the required table is empty, every build qualifies. Duplicate passes cannot satisfy a different requirement."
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
        table("Check each mandatory code", "build|required.code|EXISTS (matching pass)|Missing?", [[1,"A",true,false],[1,"B",false,true],[2,"A",true,false],[2,"B",true,false],[3,"A",false,true],[3,"B",false,true]]),
        table("Result", "id", [[2]]),
        "Build 1 lacks B, build 2 lacks nothing and build 3 lacks A and B. Counting raw passes would give build 1 a misleading total of two."
      )
    ),
    lesson("sets", "UNION, INTERSECT, and EXCEPT", "Essential", [103,104,122],
      "Combine or compare result sets with the required duplicate semantics.",
      [
        table("How each operator combines rows", "Operator|Rule", [["UNION","A row from either input."],["INTERSECT","A row present in both inputs."],["EXCEPT","A row present only in the first input."],["ALL","UNION ALL adds the two counts. INTERSECT ALL takes the smaller count. EXCEPT ALL subtracts the right count from the left, stopping at zero."]]),
        "Set operators combine complete SELECT results by column position. Both inputs need the same number of columns with compatible types. The first query supplies the output labels.",
        "Without ALL each output row is unique.",
        "Use one final ORDER BY for the combined output. NULL values in the same positions count as matching for set comparisons."
      ],
      example("Members on both lists", "Which people belong to both teams?",
        table("red", "id", [[1],[1],[2]]),
        table("blue", "id", [[1],[3]]),
        sql(`SELECT id FROM red
INTERSECT
SELECT id FROM blue
ORDER BY id;`),
        table("Check membership on both sides", "id|In red?|In blue?", [[1,true,true],[2,true,false],[3,false,true]]),
        table("Result", "id", [[1]]),
        recap("Count each ID in the output", "Operator|ID 1|ID 2|ID 3", [["UNION",1,1,1],["UNION ALL",3,1,1],["INTERSECT",1,0,0],["INTERSECT ALL",1,0,0],["EXCEPT",0,1,0],["EXCEPT ALL",1,1,0]])
      ),
      example("Compare expected and loaded quantities by row occurrence", "Each repeated (sku, location) row represents an item. Find the occurrences still missing after the import.",
        table("manifest", "sku|location", [["A",null],["A",null],["A",null],["B","X"]]),
        table("loaded", "sku|location", [["A",null],["B","X"],["C","Y"]]),
        sql(`SELECT sku, location FROM manifest
EXCEPT ALL
SELECT sku, location FROM loaded
ORDER BY sku, location NULLS LAST;`),
        table("Intermediate occurrence counts", "sku|location|manifest|loaded|missing", [["A",null,3,1,2],["B","X",1,1,0],["C","Y",0,1,0]]),
        table("Result", "sku|location", [["A",null],["A",null]]),
        "The output contains two copies of (A, NULL). Plain EXCEPT produces no rows on this input because every distinct manifest pair already appears in loaded. Reverse the comparison to see extra loaded rows."
      )
    )
  ]),
  chapter("windows", "Window Functions", "Rank tied rows, compare events, and calculate running totals, moving averages and shares.", [
    lesson("top-n", "ROW_NUMBER, RANK, and DENSE_RANK", "Essential", [1058,78,28],
      "Compare how the three ranking functions handle ties and choose the right one for a requirement.",
      [
        table("Quick reference", "SQL|What it does", [["ROW_NUMBER()","Give each row a unique position. Use a stable tie-breaker."],["RANK()","Give ties the same place and leave gaps after ties."],["DENSE_RANK()","Give ties the same place without gaps."]]),
        "A window keeps the original rows and adds a calculated column. Write function() OVER (...). PARTITION BY divides rows into groups. ORDER BY inside OVER determines position within each group.",
        "Peers are rows tied on every ordering column in the window. Use salary alone to preserve ties. Include the employee ID only when you want a unique position.",
        "Windows run after WHERE, grouping and HAVING. To filter a rank, compute it in a CTE and use WHERE in the next SELECT.",
        "The final ORDER BY controls display. It cannot change a rank already calculated inside OVER."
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
        table("Break ties only for the row number", "department_id|salary|Employee IDs in order|Rows ahead|Higher pay bands", [[10,120,"11, 12",0,0],[10,110,"13, 14",2,1],[10,100,"15",4,2],[10,90,"16",5,3],[20,115,"21",0,0],[20,105,"22",1,1]]),
        table("Result · all employees before filtering", "department_id|employee_id|salary|row_no|place|band", [[10,11,120,1,1,1],[10,12,120,2,1,1],[10,13,110,3,3,2],[10,14,110,4,3,2],[10,15,100,5,5,3],[10,16,90,6,6,4],[20,21,115,1,1,1],[20,22,105,2,2,2]]),
        recap("Ranking rules", "Function|ORDER BY|Ties|Top 3 filter|Dept. 10 rows|Dept. 20 rows", [["ROW_NUMBER()","salary DESC, employee_id","Give every row its own position","row_no <= 3",3,2],["RANK()","salary DESC","Share a position and leave gaps","place <= 3",4,2],["DENSE_RANK()","salary DESC","Share a position and advance by one for each distinct salary","band <= 3",5,2]]),
        recap("Logical order for a grouped window query", "Stage|What it does", [[1,"FROM and JOIN match input rows."],[2,"WHERE filters rows."],[3,"GROUP BY and aggregates summarize each group."],[4,"HAVING filters groups."],[5,"Window functions calculate across the remaining rows."],[6,"SELECT chooses outputs. DISTINCT removes duplicate outputs."],[7,"ORDER BY sorts. LIMIT restricts the result."]])
      ),
      example("ROW_NUMBER for up to three employees", "Return the three highest-paid employees per department. If salary ties at the cutoff, prefer the smaller employee ID.",
        table("employees", "department_id|employee_id|salary", [[10,11,120],[10,12,120],[10,13,110],[10,14,110],[10,15,100],[10,16,90],[20,21,115],[20,22,105]]),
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
        table("ranked · before WHERE row_no <= 3", "department_id|employee_id|salary|row_no|Keep?", [[10,11,120,1,true],[10,12,120,2,true],[10,13,110,3,true],[10,14,110,4,false],[10,15,100,5,false],[10,16,90,6,false],[20,21,115,1,true],[20,22,105,2,true]]),
        table("Employees returned", "department_id|employee_id|salary", [[10,11,120],[10,12,120],[10,13,110],[20,21,115],[20,22,105]]),
        "Employees 13 and 14 have the same salary. Employee 13 has the smaller ID and occupies the last available position."
      ),
      example("RANK for third place, including ties", "Return everyone whose competition rank is at most three in their department.",
        table("employees", "department_id|employee_id|salary", [[10,11,120],[10,12,120],[10,13,110],[10,14,110],[10,15,100],[10,16,90],[20,21,115],[20,22,105]]),
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place
    FROM employees
)
SELECT department_id, employee_id, salary, place
FROM ranked WHERE place <= 3
ORDER BY department_id, place, employee_id;`),
        table("ranked · before WHERE place <= 3", "department_id|employee_id|salary|place|Keep?", [[10,11,120,1,true],[10,12,120,1,true],[10,13,110,3,true],[10,14,110,3,true],[10,15,100,5,false],[10,16,90,6,false],[20,21,115,1,true],[20,22,105,2,true]]),
        table("Competition ranks returned", "department_id|employee_id|salary|place", [[10,11,120,1],[10,12,120,1],[10,13,110,3],[10,14,110,3],[20,21,115,1],[20,22,105,2]]),
        "Two people share first place in department 10, so second place is skipped. Both people at 110 share third place."
      ),
      example("DENSE_RANK for the top three distinct pay bands", "Return everyone whose pay belongs to one of the three highest distinct salaries in their department.",
        table("employees", "department_id|employee_id|salary", [[10,11,120],[10,12,120],[10,13,110],[10,14,110],[10,15,100],[10,16,90],[20,21,115],[20,22,105]]),
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
    FROM employees
)
SELECT department_id, employee_id, salary, band
FROM ranked WHERE band <= 3
ORDER BY department_id, band, employee_id;`),
        table("ranked · before WHERE band <= 3", "department_id|employee_id|salary|band|Keep?", [[10,11,120,1,true],[10,12,120,1,true],[10,13,110,2,true],[10,14,110,2,true],[10,15,100,3,true],[10,16,90,4,false],[20,21,115,1,true],[20,22,105,2,true]]),
        table("Pay bands returned", "department_id|employee_id|salary|band", [[10,11,120,1],[10,12,120,1],[10,13,110,2],[10,14,110,2],[10,15,100,3],[20,21,115,1],[20,22,105,2]]),
        "The third distinct salary in department 10 is 100. For only the third distinct band, change the filter to band = 3. Department 20 has no third band."
      )
    ),
    lesson("window-basics", "Window Aggregates and Named Windows", "Essential", [1051],
      "Compare each detail row with its group total and mean.",
      [
        table("Grouped or windowed?", "Expression|What you get", [["SUM(amount) with GROUP BY team","Return one total row per team."],["SUM(amount) OVER ()","Show the overall total beside every fee."],["SUM(amount) OVER w","Show each team total when w partitions by team."],["AVG(amount) OVER w","Show each team mean using that same window."]]),
        "GROUP BY collapses each team into one row. OVER keeps the individual fees and adds a calculation beside each one.",
        "Define a reusable window with WINDOW w AS (...) after grouping and before the final ORDER BY. With no window ordering, all rows in the partition contribute.",
        "A named window can be used by more than one calculation in the same SELECT. Separate multiple definitions with commas."
      ],
      example("Each fee beside its team mean", "Compare a row, its team and the full input.",
        table("fees", "id|team|amount", [[1,"A",4],[2,"A",8],[3,"B",5]]),
        sql(`SELECT id, amount, SUM(amount) OVER w AS team_total,
       AVG(amount) OVER w AS team_mean,
       SUM(amount) OVER () AS all_fees
FROM fees
WINDOW w AS (PARTITION BY team)
ORDER BY id;`),
        table("Partition totals before attaching them to the fees", "Partition|Amounts|SUM|AVG", [["Team A","4 + 8",12,6],["Team B","5",5,5],["All fees","4 + 8 + 5",17,"17 / 3"]]),
        table("Result", "id|amount|team_total|team_mean|all_fees", [[1,4,12,6,17],[2,8,12,6,17],[3,5,5,5,17]]),
        "To keep only fees above their team mean, calculate the mean in a CTE and filter in the outer query."
      )
    ),
    lesson("first-latest", "Window Partitioning, Tie-Breakers, and DISTINCT ON", "Essential", [123,46,23],
      "Choose one winner with a unique sort order or keep ties when the question asks for all matching rows.",
      [
        table("Quick reference", "SQL|What it does", [["PARTITION BY account_id","Restart the calculation for each account."],["ORDER BY event_at DESC, event_id DESC","Put the latest event first. Break time ties by the larger ID."],["DISTINCT ON (account_id)","Keep the first row per account in PostgreSQL. Start ORDER BY with account_id."]]),
        "Use RANK() with the timestamp alone to keep all events tied for the latest time."
      ],
      example("Keep the latest imported event per account", "Return the latest event for each account. For equal timestamps, prefer the greatest event ID.",
        table("events", "account_id|event_id|event_at", [[7,12,"10:00"],[7,15,"11:00"],[7,19,"11:00"]]),
        sql(`SELECT DISTINCT ON (account_id)
       account_id, event_id, event_at
FROM events
ORDER BY account_id, event_at DESC, event_id DESC;`),
        table("After ORDER BY · keep the first row per account", "account_id|event_at|event_id|Keep?", [[7,"11:00",19,true],[7,"11:00",15,false],[7,"10:00",12,false]]),
        table("Result", "account_id|event_id|event_at", [[7,19,"11:00"]]),
        "The descending event ID makes the choice deterministic when two events share the latest time.",
        recap("Positions within the account", "event_id|ROW_NUMBER() latest first|RANK() latest first|ROW_NUMBER() earliest first", [[12,3,3,1],[15,2,1,2],[19,1,1,3]]),
        recap("One row, all ties or a specific position", "Goal|Rule|Rows kept", [["One latest","ROW_NUMBER() OVER (ORDER BY event_at DESC, event_id DESC) = 1",1],["All latest","RANK() OVER (ORDER BY event_at DESC) = 1",2],["Third event","ROW_NUMBER() OVER (ORDER BY event_at, event_id) = 3",1]])
      )
    ),
    lesson("lag", "LAG and LEAD", "Essential", [1022,1053,62],
      "Read adjacent observations and check whether the adjacent row belongs to the required period.",
      [
        table("Quick reference", "SQL|What it does", [["LAG(x)","Read x from the previous row in window order."],["LEAD(x)","Read x from the next row in window order."],["LAG(x, n, fallback)","Look back n rows. Use the fallback only when that row does not exist."]]),
        "Both take (value, offset, default) followed by OVER. The optional default replaces a missing row only. A present row whose value is NULL stays NULL.",
        input("series", "pos|x", [[1,10],[2,20],[3,50]]),
        table("At position 2 · window ordered by pos", "Expression|Reads|Result", [["LAG(x)","Previous row",10],["LEAD(x)","Next row",50],["LAG(x, 2)","Two rows back",null],["LEAD(x, 2, 0)","Fallback if no such row",0]]),
        "A missing month has no row. Check the adjacent date before reporting calendar growth.",
        "For “the next event after X,” calculate neighbors before filtering to X. Filtering first would show the next X instead of the next event."
      ],
      example("Neighbors in the same group", "Show the previous and next observed price. Sequence numbers can skip.",
        table("quotes", "sku|seq|price", [["A",1,10],["A",3,20],["A",5,50],["B",2,9]]),
        sql(`SELECT sku, seq, LAG(price) OVER w AS before_price,
       LEAD(price) OVER w AS after_price
FROM quotes
WINDOW w AS (PARTITION BY sku ORDER BY seq)
ORDER BY sku, seq;`),
        table("Find neighboring rows within each SKU", "sku|seq|Previous seq|Next seq", [["A",1,null,3],["A",3,1,5],["A",5,3,null],["B",2,null,null]]),
        table("Result", "sku|seq|before_price|after_price", [["A",1,null,20],["A",3,10,50],["A",5,20,null],["B",2,null,null]])
      ),
      example("Compare March to February and April to March", "Compute growth only when the immediately preceding calendar month exists.",
        table("monthly_revenue", "store_id|month_start|revenue", [[1,"2025-01-01",80],[1,"2025-03-01",100],[1,"2025-04-01",110]]),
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
        table("adjacent", "store_id|month_start|revenue|prev_month|prev_revenue", [[1,"2025-01-01",80,null,null],[1,"2025-03-01",100,"2025-01-01",80],[1,"2025-04-01",110,"2025-03-01",100]]),
        table("Result", "store_id|month_start|growth", [[1,"2025-01-01",null],[1,"2025-03-01",null],[1,"2025-04-01",0.1]]),
        "March has no February comparison. April can compare with March. To label the following recorded month, use LEAD(month_start) with the same ordering."
      ),
      example("The next recorded state", "For each observation show what follows it, even if the next value is missing.",
        table("changes", "id|status", [[1,"new"],[2,null],[3,"closed"]]),
        sql(`SELECT id, status, LEAD(status, 1, 'end') OVER (ORDER BY id) AS next_state
FROM changes ORDER BY id;`),
        table("A missing row and a missing value", "id|Next ID|Next row exists?|Use fallback?", [[1,2,true,false],[2,3,true,false],[3,null,false,true]]),
        table("Result", "id|status|next_state", [[1,"new",null],[2,null,"closed"],[3,"closed","end"]]),
        "The default argument applies only when there is no next row. Row 1 has a next row whose status is NULL. Filtering out missing statuses before computing LEAD would change its neighbor."
      )
    ),
    lesson("frames", "Window Frames with ROWS, RANGE, and GROUPS", "Essential", [1023,117,1052],
      "Choose whether a frame counts rows, ordering values, or peer groups.",
      [
        table("Quick reference", "SQL|What it does", [["ROWS","Count individual rows in the window order."],["RANGE","Measure distance in the ordering value, such as days."],["GROUPS","Count groups of rows tied on the ordering key."]]),
        "A partition is the whole group. A frame picks the rows contributing to the current calculation. Peers have equal window ordering keys.",
        table("Read the frame endpoints", "Boundary|Meaning", [["UNBOUNDED PRECEDING","Beginning of this partition."],["1 PRECEDING","One unit before the current position."],["CURRENT ROW","This position, including peers for RANGE or GROUPS."],["1 FOLLOWING","One unit after this position."],["UNBOUNDED FOLLOWING","End of this partition."]]),
        "Write mode BETWEEN start AND end after the window ORDER BY. For a time distance, RANGE uses a single ordering column and an INTERVAL. ROWS can use an ID to break ties.",
        "CURRENT ROW includes peers for RANGE and GROUPS. With ORDER BY, the default frame runs from the partition start through the last current peer."
      ],
      example("Compare a previous row with a previous calendar day", "Compare three frames including the previous event, the previous calendar day or the previous observed date group.",
        table("credits_ledger", "account_id|entry_id|credit_day|credits", [[1,1,"2025-01-01",10],[1,2,"2025-01-04",20],[1,3,"2025-01-04",5]]),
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
        table("Entry IDs in each frame before SUM", "entry_id|ROWS|RANGE|GROUPS", [[1,"1","1","1"],[2,"1, 2","2, 3","1, 2, 3"],[3,"2, 3","2, 3","1, 2, 3"]]),
        table("Frame results for one account", "entry_id|credit_day|credits|by_row|by_day|by_group", [[1,"2025-01-01",10,10,10,10],[2,"2025-01-04",20,30,25,35],[3,"2025-01-04",5,25,25,35]]),
        recap("From one preceding unit through the current row", "Mode|Unit|At the first Jan 4 entry|SUM(credits)", [["ROWS","One physical row in sort order","Jan 1 and the first Jan 4 row",30],["RANGE","A distance of one day","All entries from Jan 3 through Jan 4",25],["GROUPS","One distinct date group","Jan 1 and both Jan 4 entries",35]])
      )
    ),
    lesson("running-total", "Running Total with SUM OVER", "Essential", [85,91],
      "Accumulate transactions in order and reset the balance at the right boundary.",
      [
        table("Quick reference", "SQL|What it does", [["SUM(amount) OVER (...)","Calculate a total without collapsing rows."],["PARTITION BY acct","Restart the total for each account."],["ORDER BY day, id ROWS UNBOUNDED PRECEDING","Include each row from the first through the current row in a stable order."]]),
        "Add the month to PARTITION BY to reset monthly. For one balance per day, group movements by day before computing the window.",
        table("Check the short and long forms", "Frame|Included rows", [["ROWS UNBOUNDED PRECEDING","The partition start through the current row."],["ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW","Exactly the same frame, written in full."],["ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING","Prior rows only. The first row has no prior sum."]])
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
        table("Frames restart at each new account or month", "id|entries in frame|calculation", [[1,"1","40"],[2,"1, 2","40 + 20"],[3,"1, 2, 3","40 + 20 − 5"],[4,"4","9"],[5,"5","12"]]),
        table("Result", "acct|day|id|amount|mtd", [[7,"2025-01-30",1,40,40],[7,"2025-01-31",2,20,60],[7,"2025-01-31",3,-5,55],[7,"2025-02-01",4,9,9],[8,"2025-02-01",5,12,12]]),
        "January 31 ends at 55. To show only that day, filter in an outer query after the window has included the opening 40."
      )
    ),
    lesson("moving-average", "Moving Average with AVG OVER", "Essential", [26,134],
      "Compare the last three observations with the last three calendar days.",
      [
        table("Quick reference", "SQL|What it does", [["AVG(value) OVER (...)","Average the non-NULL readings in the frame."],["ROWS BETWEEN 2 PRECEDING AND CURRENT ROW","Use up to three observations regardless of date gaps."],["RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW","For daily dates, include observations from today and the previous two days."]]),
        "ROWS counts observations. RANGE uses a distance in the ordering value. Missing dates contribute no observations unless you explicitly add them.",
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
        "April 3 and 4 have no observations. A calendar range limits the dates included but does not create missing rows.",
        "To treat unobserved dates as zero, build a calendar first. For April 5 the three calendar dates are shown below.",
        recap("Calendar after LEFT JOIN", "day|reading|COALESCE(reading, 0)", [["2025-04-03",null,0],["2025-04-04",null,0],["2025-04-05",30,30]]),
        recap("AVG(reading) at April 5", "Window at April 5|Included values|Average", [["ROWS BETWEEN 2 PRECEDING AND CURRENT ROW","10, 20, 30",20],["RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW","30",30],["AVG(COALESCE(reading, 0)) over a three-day calendar","0, 0, 30",10]])
      )
    ),
    lesson("value-functions", "FIRST_VALUE, LAST_VALUE, and NTH_VALUE", "Standard", [1034,125],
      "Read a position within a frame while retaining each event.",
      [
        table("Quick reference", "SQL|What it does", [["FIRST_VALUE(state)","Read the first state in the frame."],["NTH_VALUE(state, n)","Read position n, starting at 1. A missing position returns NULL."],["LAST_VALUE(state)","Read the last visible state in the frame."]]),
        "These functions read positions within the current frame. For a final state on every row, end the frame at UNBOUNDED FOLLOWING.",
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
        table("Visible states in each frame", "ticket|seq|Through current row|Full partition", [[1,1,"new","new, open, closed"],[1,2,"new, open","new, open, closed"],[1,3,"new, open, closed","new, open, closed"],[2,1,"new","new"]]),
        table("Result", "ticket|seq|so_far|first_state|second_state|final_state", [[1,1,"new","new","open","closed"],[1,2,"open","new","open","closed"],[1,3,"closed","new","open","closed"],[2,1,"new","new",null,"new"]]),
        "The first row already shows closed as the final state. Ticket 2 has no second row, so its second state is NULL.",
        recap("Ticket 1 · full frame ordered by seq", "Expression|Position|Result", [["FIRST_VALUE(state)","First","new"],["NTH_VALUE(state, 2)","Second, counting from 1","open"],["LAST_VALUE(state)","Last","closed"]]),
        recap("Ticket 1 · LAST_VALUE at seq = 2", "Frame|LAST_VALUE(state)", [["ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW","open"],["ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING","closed"]])
      )
    ),
    lesson("window-share", "Partition Totals and Share of Total", "Standard", [126],
      "Calculate a percentage of a group without joining a separate totals table.",
      [
        table("Quick reference", "SQL|What it does", [["SUM(qty)","Calculate the total for each product group."],["SUM(SUM(qty)) OVER (PARTITION BY store)","Add the product totals within the store."],["100.0 * units / NULLIF(store_units, 0)","Express a product’s share as a percentage. A zero denominator gives NULL."]]),
        "Omit ORDER BY inside OVER to use the whole partition as the denominator. OVER () uses the whole input.",
        "Here SUM(qty) gives a product total. SUM(SUM(qty)) OVER (PARTITION BY store) adds those product totals within each store."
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
        table("After grouping, before the window", "store|sku|units", [[1,"A",3],[1,"B",7],[2,"C",0]]),
        table("Result", "store|sku|units|store_units|pct", [[1,"A",3,10,30],[1,"B",7,10,70],[2,"C",0,0,null]]),
        "The two A rows become 3 units before the window sees them. To show A alone with a 30% share, filter the finished result. A WHERE filter on A inside this query would give 100%."
      )
    ),
    lesson("quantiles", "NTILE, PERCENT_RANK, and CUME_DIST", "Optional", [127,1041],
      "Choose between balanced row buckets and percentile positions that respect ties.",
      [
        table("Distribution functions", "Function|Calculation", [["NTILE(2)","Two batches, larger batches first if uneven"],["PERCENT_RANK()","(rank − 1) / (rows − 1)"],["CUME_DIST()","Rows through the last peer / rows"]]),
        "NTILE(n) divides sorted rows into n numbered buckets, starting at 1. PERCENT_RANK measures the start of a tie. CUME_DIST measures how much of the partition lies at or below a value in ascending order.",
        "Order NTILE by cost, id for a stable split. Order PERCENT_RANK and CUME_DIST by cost alone to preserve ties.",
        "For a single row, PERCENT_RANK is 0 and CUME_DIST is 1."
      ],
      example("Split a queue into two batches", "Balance worker loads and show how ties affect percentile positions.",
        table("jobs", "id|cost", [[1,10],[2,20],[3,20],[4,40]]),
        sql(`SELECT id, cost, NTILE(2) OVER (ORDER BY cost, id) AS batch,
       ROUND((PERCENT_RANK() OVER w)::numeric, 2) AS pct_rank,
       CUME_DIST() OVER w AS cumulative
FROM jobs
WINDOW w AS (ORDER BY cost)
ORDER BY cost, id;`),
        table("Ranking inputs for the two distributions", "id|cost|RANK()|Rows at or below cost|Rows in partition", [[1,10,1,1,4],[2,20,2,3,4],[3,20,2,3,4],[4,40,4,4,4]]),
        table("Result", "id|cost|batch|pct_rank|cumulative", [[1,10,1,0,0.25],[2,20,1,0.33,0.75],[3,20,2,0.33,0.75],[4,40,2,1,1]]),
        "The two jobs costing 20 split across batches. Both rank second, and three of four jobs cost at most 20. Adding id to w would break the tie and change both percentile calculations.",
        recap("Compare two rows tied in second place out of four", "Measure|Numerator|Denominator|Value", [["PERCENT_RANK()",1,3,"1/3"],["CUME_DIST()",3,4,"3/4"]])
      )
    ),
    lesson("frequencies", "Cumulative Frequencies and Median Positions", "Standard", [52,57],
      "Find the middle observation without expanding a histogram.",
      [
        table("Quick reference", "SQL|What it does", [["SUM(frequency) OVER (ORDER BY wait ROWS UNBOUNDED PRECEDING)","Find the last position occupied by each wait time."],["last_pos - frequency + 1","Find its first position."],["(n + 1) / 2 and (n + 2) / 2","Use integer division for the two middle positions. They coincide for odd n."]]),
        "Each row represents a value repeated a positive integer number of times. The running frequency is its last position. Subtract its frequency and add one for its first position.",
        table("Middle positions using integer division", "n|(n + 1) / 2|(n + 2) / 2", [[5,3,3],[6,3,4]]),
        "Find the values covering these positions and average them. A percentile over the distinct values alone would ignore their frequencies.",
        "For an even total, each bucket can cover one or both middle positions. A conditional aggregate can retrieve each value separately before averaging."
      ],
      example("Find the median wait from counts", "Which positions does each wait time occupy in the sorted observations?",
        table("wait_histogram", "wait|frequency", [[2,2],[5,3],[12,1]]),
        sql(`WITH ends AS (
    SELECT wait, frequency,
           SUM(frequency) OVER (ORDER BY wait ROWS UNBOUNDED PRECEDING) AS last_pos
    FROM wait_histogram
)
SELECT wait, frequency, last_pos - frequency + 1 AS first_pos, last_pos
FROM ends ORDER BY wait;`),
        table("ends · running frequency", "wait|frequency|last_pos", [[2,2,2],[5,3,5],[12,1,6]]),
        table("Position ranges after cumulative sum", "wait|frequency|first_pos|last_pos", [[2,2,1,2],[5,3,3,5],[12,1,6,6]]),
        recap("Reading the median from the position ranges", "n|Position 3|Position 4|Median", [[6,5,5,5]])
      ),
      example("Two different middle values", "How do we handle a midpoint between buckets?",
        table("histogram", "v|freq", [[2,2],[8,1],[10,1]]),
        sql(`WITH spans AS (
  SELECT v, freq, SUM(freq) OVER () AS n,
         SUM(freq) OVER (ORDER BY v ROWS UNBOUNDED PRECEDING) AS hi
  FROM histogram
), bounds AS (
  SELECT v, hi - freq + 1 AS lo, hi, (n + 1) / 2 AS p, (n + 2) / 2 AS q
  FROM spans
)
SELECT (MAX(v) FILTER (WHERE p BETWEEN lo AND hi)
      + MAX(v) FILTER (WHERE q BETWEEN lo AND hi)) / 2.0 AS median
FROM bounds;`),
        table("spans · total and running frequency", "v|freq|n|hi", [[2,2,4,2],[8,1,4,3],[10,1,4,4]]),
        table("bounds · locate both middle positions", "v|lo|hi|p|q|Contains", [[2,1,2,2,3,"p"],[8,3,3,2,3,"q"],[10,4,4,2,3,"Neither"]]),
        table("Result", "median", [[5]]),
        "The integer frequencies sum to four. Position 2 contains 2 and position 3 contains 8."
      )
    )
  ]),
  chapter("sequences", "Sequences, CTEs, and Recursion", "Find runs of dates, identify sessions, and build queries in stages.", [
    lesson("cte", "Chaining CTEs for Aggregation and Ranking", "Essential", [27],
      "Name intermediate result sets and control the grain of each step.",
      [
        table("Quick reference", "SQL|What it does", [["WITH workshop_totals AS (...)","Aggregate sales to one total per workshop and track."],["ranked AS (...)","Read those totals and number workshops within each track."],["WHERE rn <= 2","Keep the first two workshops in each track."]]),
        "Separate transformations when the meaning of one row changes. Later CTEs can read earlier ones within the same statement.",
        "A named result may be folded into the surrounding query or evaluated separately. Naming a step alone makes no speed guarantee."
      ],
      example("Rank workshops after aggregating ticket sales", "Find the two highest-revenue workshops in each track, resolving ties by the lower workshop ID.",
        table("sales", "track_id|workshop_id|revenue", [[1,7,50],[1,7,60],[1,8,55],[1,9,80]]),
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
        table("workshop_totals", "track_id|workshop_id|total", [[1,7,110],[1,8,55],[1,9,80]]),
        table("Output of ranked for one track", "track_id|workshop_id|total|rn", [[1,7,110,1],[1,9,80,2],[1,8,55,3]]),
        table("Result", "track_id|workshop_id|total", [[1,7,110],[1,9,80]]),
        "Ranking the raw sales would compare individual sales. Sum by workshop first.",
        recap("How the row count changes", "SQL stage|One row per|Rows", [["FROM sales","Sale",4],["GROUP BY track_id, workshop_id","Workshop in a track",3],["ROW_NUMBER() OVER (...)","Ranked workshop",3],["WHERE rn <= 2","Selected workshop",2]])
      )
    ),
    lesson("streaks", "Date Arithmetic and Gaps and Islands", "Essential", [41,55],
      "Turn consecutive dates into a shared grouping key.",
      [
        recap("Change the time unit", "Unit|Unique key|Subtract from key", [["Day","Calendar date","Position in days"],["Week","Monday of each week","7 × position in days"],["Month","12 × year + month","Position"]]),
        "An island is a run with no gaps. Remove repeated days per person. Consecutive days and their row numbers both rise by one, so their difference stays fixed.",
        "Cast the row number to int for date subtraction. For weeks, use DATE_TRUNC('week', day)::date for Monday and subtract seven days per position.",
        "For a streak with a separate eligibility rule, qualify people against their full history. Filtering to eligible events before numbering can remove days from a streak."
      ],
      example("Group a member’s consecutive visits", "Identify the start, end, and length of each visiting streak.",
        table("visits", "member_id|visited_day", [[1,"2025-06-01"],[1,"2025-06-01"],[1,"2025-06-02"],[1,"2025-06-04"],[1,"2025-06-05"]]),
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
        table("days · one row per member and date", "member_id|visited_day", [[1,"2025-06-01"],[1,"2025-06-02"],[1,"2025-06-04"],[1,"2025-06-05"]]),
        table("One member after numbering distinct dates", "visited_day|row number|island", [["2025-06-01",1,"2025-05-31"],["2025-06-02",2,"2025-05-31"],["2025-06-04",3,"2025-06-01"],["2025-06-05",4,"2025-06-01"]]),
        table("Result", "member_id|start_day|end_day|days", [[1,"2025-06-01","2025-06-02",2],[1,"2025-06-04","2025-06-05",2]]),
        "The output has two streaks of two days each. To work with consecutive months, use a numeric calendar key such as year × 12 + month before subtracting the row number."
      )
    ),
    lesson("sessions", "Sessionization with LAG and Cumulative SUM", "Essential", [116],
      "Assign a group number whenever an event meets the session reset condition.",
      [
        table("Quick reference", "SQL|What it does", [["LAG(event_at)","Read the previous event time within each user’s history."],["CASE WHEN ... THEN 1 ELSE 0 END","Flag the first event and each gap above the threshold."],["SUM(starts_session) OVER (...)","Add the flags in order to number sessions."]]),
        "Use the same ordering for both windows. Break timestamp ties with event_id."
      ],
      example("Number sessions with a 30-minute threshold", "Start a new session on the first event or when a gap is strictly greater than 30 minutes.",
        table("events", "user_id|event_id|event_at", [[7,1,"2025-06-01 09:00:00"],[7,2,"2025-06-01 09:30:00"],[7,3,"2025-06-01 10:01:00"],[7,4,"2025-06-01 10:01:00"]]),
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
        table("Events on June 1 · compare each gap with 30 minutes", "event_id|event_at|prev_at|Gap (minutes)|starts_session|session_no", [[1,"09:00",null,null,1,1],[2,"09:30","09:00",30,0,1],[3,"10:01","09:30",31,1,2],[4,"10:01","10:01",0,0,2]]),
        table("Result", "user_id|event_id|session_no", [[7,1,1],[7,2,1],[7,3,2],[7,4,2]]),
        "Group by user_id and session_no to compute session start, end, and event count. The first two events are in the same session because the gap is exactly 30 minutes."
      )
    ),
    lesson("fill", "Forward Fill with COUNT and MAX", "Standard", [30],
      "Carry the most recent known value through a run of missing observations.",
      [
        table("Quick reference", "SQL|What it does", [["COUNT(level) OVER (...)","Start a new group at each non-NULL reading."],["MAX(level) OVER (PARTITION BY device, grp)","Copy the group’s only known value into subsequent gaps."],["LAG(level)","Look back just one row. Two consecutive gaps can defeat this approach."]]),
        "COUNT(value) increases only at a known value. Each new count starts a group containing one known value and any following gaps.",
        table("Forward fill in time order", "Input|COUNT(value) over rows so far|MAX within count group", [[null,0,null],[8,1,8],[null,1,8],[3,2,3],[null,2,3]]),
        "Group by entity and running count. A running MAX over the entire entity would incorrectly retain 8 after the value falls to 3.",
        table("Why not just take the previous value?", "Input|LAG(value)|Forward fill", [[9,null,9],[null,9,9],[null,null,9],[4,null,4]])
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
        table("runs · COUNT(level) advances on non-NULL values", "device|seq|level|grp", [[1,1,null,0],[1,2,9,1],[1,3,null,1],[1,4,4,2],[1,5,null,2],[2,1,null,0]]),
        table("Result", "device|seq|grp|filled", [[1,1,0,null],[1,2,1,9],[1,3,1,9],[1,4,2,4],[1,5,2,4],[2,1,0,null]]),
        "At sequence 4 the group changes to 2, so 4 displaces 9. Device 2 starts its own group 0. No value crosses the device boundary."
      )
    ),
    lesson("interval-islands", "Interval Merging and Running MAX", "Standard", [129],
      "Combine overlapping intervals even when a short interval sits inside a long one.",
      [
        table("Quick reference", "SQL|What it does", [["MAX(hi) OVER (... ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)","Find the furthest end among earlier spans."],["lo > edge","Start a new group after a gap. Flag the first row as well."],["SUM(CASE ... END) OVER (...)","Give connected intervals the same group number."]]),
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
        table("Running boundary before each interval", "id|lo|hi|edge|Start flag|grp", [[1,1,8,null,1,1],[2,2,3,8,0,1],[3,6,9,8,0,1],[4,9,10,9,0,1],[5,12,14,10,1,2]]),
        table("Result", "start_at|end_at", [[1,10],[12,14]]),
        "Before interval 3, the previous end is 3 but the covered edge is 8. Start 6 still belongs to the first island. For many resources, partition both windows by resource and include it in GROUP BY.",
        recap("Why the running maximum matters for span 3", "Method|Prior end|New start|New group?", [["LAG(hi)",3,6,"Yes · incorrect"],["MAX(hi) over prior rows",8,6,"No"]])
      )
    ),
    lesson("recursive", "Recursive CTEs, Anchors, and Termination", "Optional", [113],
      "Define a starting row, a recursive step, and the condition that ends a traversal.",
      [
        table("Quick reference", "SQL|What it does", [["WITH RECURSIVE","Let the query read rows from its previous iteration."],["Anchor SELECT","Choose the starting manager at depth zero."],["UNION ALL and recursive SELECT","Follow each reporting link one level down. Stop when no rows are produced."]]),
        "The list in team(employee_id, depth) names the result columns. The anchor and recursive SELECT must return compatible columns in the same order. Each step reads the rows from the previous step.",
        "This assumes an acyclic tree. For graphs with cycles, track visited nodes along each path or enforce a depth bound."
      ],
      example("Walk an employee hierarchy", "Return every report below manager 10 and the number of reporting links from that manager.",
        table("employees", "employee_id|manager_id", [[10,null],[20,10],[30,10],[40,20]]),
        sql(`WITH RECURSIVE team(employee_id, depth) AS (
    SELECT employee_id, 0 FROM employees WHERE employee_id = 10
    UNION ALL
    SELECT e.employee_id, t.depth + 1
    FROM employees e JOIN team t ON e.manager_id = t.employee_id
)
SELECT employee_id, depth FROM team WHERE depth > 0
ORDER BY depth, employee_id;`),
        table("Rows produced by iteration", "iteration|employee_id|manager_id|depth", [[0,10,null,0],[1,20,10,1],[1,30,10,1],[2,40,20,2]]),
        table("Result", "employee_id|depth", [[20,1],[30,1],[40,2]]),
        "The output includes 20 and 30 at depth 1 and 40 at depth 2. Manager 10 is an anchor used to start traversal. An acyclic employee tree terminates at employees who have no reports."
      )
    )
  ]),
  chapter("performance", "Query Rewrites, Execution Plans, and Partitioning", "Preserve query results, then evaluate the execution plan.", [
    lesson("rewrites", "Indexable Predicates and Query Equivalence", "Standard", [1027],
      "Rewrite predicates to support available access paths while preserving the same rows.",
      [
        table("Quick reference", "SQL|What it does", [["DATE_TRUNC('month', occurred_at) = ...","Compare a computed month with the target month."],["occurred_at >= start_ts AND occurred_at < end_ts","Give a plain timestamp index lower and upper search bounds."],["EXCEPT ALL","Compare both directions to detect missing rows and differing duplicate counts."]]),
        "An index is a separate structure that helps locate table rows by a key. An indexable predicate gives the database a search condition it can apply directly to that key.",
        "A B-tree index orders keys. An equality or range on the indexed column can narrow a scan. Applying a function to each key may require a matching expression index.",
        table("March in local time", "occurred_at|<= March 31 midnight|>= March 1 AND < April 1", [["2025-03-31 12:00",false,true],["2025-04-01 00:00",false,false]]),
        "Check identical boundaries and time zones before comparing plans. A broad range may still favor a full scan.",
        table("Test the rewrite", "Check|Why it matters", [["Same type and time zone","A local month may start on a different UTC date."],["Same rows and duplicates","Check both directions with EXCEPT ALL."],["Same data","Changing input can make equivalent queries look different."]]),
        "In SQL, -- begins a comment that ends at the line break. Run the two statements separately to compare them."
      ],
      example("Rewrite a monthly timestamp filter", "Filter the March 2025 rows from an occurred_at timestamp column with a plain B-tree index.",
        table("events", "event_id|occurred_at", [[1,"2025-02-28 23:59:59.999"],[2,"2025-03-01 00:00"],[3,"2025-03-31 23:59:59.999"],[4,"2025-04-01 00:00"]]),
        sql(`-- Original query
SELECT event_id FROM events
WHERE DATE_TRUNC('month', occurred_at) = TIMESTAMP '2025-03-01';

-- Range query
SELECT event_id FROM events
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01';`),
        table("Both predicates on timestamp without time zone", "event_id|occurred_at|original|range", [[1,"2025-02-28 23:59:59.999","excluded","excluded"],[2,"2025-03-01 00:00","included","included"],[3,"2025-03-31 23:59:59.999","included","included"],[4,"2025-04-01 00:00","excluded","excluded"]]),
        table("Result of either SELECT · order unspecified", "event_id", [[2],[3]]),
        "Both queries use local timestamps. With a matching time index the range can provide scan bounds."
      )
    ),
    lesson("plans", "EXPLAIN, Scan Types, and Multicolumn Indexes", "Essential", [],
      "Read estimates, actual rows, loops, and buffer usage before choosing an index.",
      [
        table("Reading a plan", "Field or node|Meaning", [["Seq Scan","Read the table and test rows."],["Index Scan","Find keys in the index and visit table rows."],["Index Only Scan","Use indexed data, checking the table if visibility requires it."],["Bitmap Heap Scan","Visit table pages identified by a bitmap."],["Actual rows × loops","Approximate total rows emitted by this node."],["Nested Loop","Run an inner lookup for each outer row."]]),
        "A plan is a tree of operations. Read from scans up to their parent joins. The planner estimates cardinality, the number of output rows, before execution.",
        "EXPLAIN shows estimates. EXPLAIN ANALYZE executes the query and reports actual work. BUFFERS distinguishes cached blocks from blocks read.",
        "An index on (device_id, occurred_at) orders time within each device. An equality on device followed by a time range can bound each lookup.",
        table("Read one node before the whole tree", "Reported field|Interpretation", [["rows=20","The estimate per execution."],["actual rows=30 loops=4","About 120 emitted rows overall."],["shared hit=12 read=2","12 shared-buffer hits and 2 reads. A read may still come from the OS cache."]])
      ],
      example("Investigate repeated joins on an event report", "A report with a region filter and a time range is slower than expected. Inspect the plan before changing indexes.",
        table("events", "event_id|device_id|occurred_at", [[1,2,"2025-04-30 12:00"],[2,3,"2025-04-20 10:00"],[3,2,"2025-03-31 14:00"]]),
        table("devices", "device_id|region", [[2,"East"],[3,"West"]]),
        sql(`EXPLAIN (ANALYZE, BUFFERS)
SELECT e.event_id, d.region
FROM events e JOIN devices d USING (device_id)
WHERE d.region = 'East' AND e.occurred_at >= TIMESTAMP '2025-04-01';`),
        table("SELECT alone · without EXPLAIN", "event_id|region", [[1,"East"]]),
        "EXPLAIN ANALYZE returns a plan. The following example uses a separate production workload. A small sample can produce a different plan.",
        table("Production workload · filter counts", "Metric|Count", [["Events on or after April 1",120000],["Matching East devices per event",1]]),
        table("Illustrative plan excerpt", "plan node|estimated rows|actual rows per loop|loops", [["Seq Scan on events",500,120000,1],["Index Scan on devices",1,1,120000],["Nested Loop",500,120000,1]]),
        "The event scan produces 240 times the estimate. The inner lookup runs 120,000 times. Check statistics and the selectivity of both filters."
      )
    ),
    lesson("partitions", "Partition Pruning and Planner Statistics", "Standard", [119],
      "Distinguish skipping partitions from finding rows within one partition.",
      [
        table("Quick reference", "SQL|What it does", [["PARTITION BY RANGE","Store rows in partitions defined by key boundaries."],["WHERE occurred_at >= ... AND occurred_at < ...","Allow the database to skip partitions outside the time range."],["ANALYZE","Refresh statistics used to estimate how many rows will match."]]),
        "A physical partition is a separate piece of a table with defined key bounds. Window PARTITION BY only groups query rows for calculation.",
        "Date partitions store disjoint ranges. A compatible filter lets the planner or executor skip ranges that cannot match.",
        "Partition bounds determine what can be skipped. Statistics help estimate the rows remaining. ANALYZE refreshes those statistics."
      ],
      example("Read only the March event partition", "Events are range-partitioned by occurred_at with monthly, half-open bounds.",
        input("device_events", "occurred_at", [["2025-02-28 23:59"],["2025-03-01 00:00"],["2025-03-31 12:00"],["2025-04-01 00:00"]]),
        sql(`EXPLAIN
SELECT COUNT(*) FROM device_events
WHERE occurred_at >= TIMESTAMP '2025-03-01'
  AND occurred_at <  TIMESTAMP '2025-04-01';`),
        table("Partitions that can satisfy the filter", "partition|bounds|candidate", [["February","[Feb 1, Mar 1)","no"],["March","[Mar 1, Apr 1)","yes"],["April","[Apr 1, May 1)","no"]]),
        table("SELECT alone · without EXPLAIN", "count", [[2]]),
        "A sequential scan of March alone is consistent with successful pruning. A query returning the right rows does not prove which partitions ran.",
        recap("Separate two decisions", "Question|Evidence", [["Did pruning work?","Check which partitions ran."],["How did the chosen partition run?","Check the scan node and actual rows."]])
      )
    ),
    lesson("keyset", "Keyset Pagination and Composite Ordering", "Standard", [120],
      "Resume from the last returned row when sort directions differ.",
      [
        table("Start after the saved row", "Sort direction|Strict test", [["ASC","Use > for later keys."],["DESC","Use < for later keys."],["Same first key","Compare the next key in its own direction."]]),
        "A cursor records the complete last sort key. For non-null keys, compare the first column, then break ties with the next column.",
        "LIMIT 10 OFFSET 20 skips 20 rows and returns up to 10. A cursor can seek from the last key using a matching index. Changing sort keys can move rows between pages."
      ],
      example("Continue a priority queue", "Return the next two tickets after the last row on the first page.",
        table("tickets", "id|priority", [[10,5],[13,5],[20,5],[2,4],[21,3]]),
        table("First page", "id|priority", [[10,5],[13,5]]),
        sql(`SELECT id, priority FROM tickets
WHERE priority < 5 OR (priority = 5 AND id > 13)
ORDER BY priority DESC, id ASC LIMIT 2;`),
        table("Apply the cursor before LIMIT", "priority|id|After cursor?|Reason", [[5,10,"No","Earlier ID"],[5,13,"No","Saved row"],[5,20,"Yes","Later ID"],[4,2,"Yes","Lower priority"],[3,21,"Yes","Lower priority"]]),
        table("Result", "id|priority", [[20,5],[2,4]]),
        "Use < for the descending priority and > for the ascending ID. The saved row itself is excluded."
      )
    ),
    lesson("join-plans", "Nested Loop, Hash Join, and Merge Join", "Standard", [],
      "Read how a join runs and distinguish extra work from extra result rows.",
      [
        recap("Reading join nodes", "Node|How it finds matches|Useful when", [["Nested Loop","Search inner input for each outer row","Few outer rows and cheap lookups"],["Hash Join","Build a hash table and probe equal keys","Large unsorted inputs with equality keys"],["Merge Join","Advance through two sorted inputs","Both sides already have compatible ordering"]]),
        "The same logical join can use different physical algorithms. Compare input sizes, ordering and repeated work.",
        "Duplicates still produce every matching pair. Look for repeated probes, a hash split into many batches or a sort that spills to disk.",
        "A hash join stores one input by key. Batches split that work when memory is limited. A sort spill means the sort used temporary disk space."
      ],
      example("Read a hash join", "Which relation supplies the hash table?",
        input("items", "ord", [[1],[1],[2]]),
        table("payments", "ord|amount", [[1,10],[2,20]]),
        sql(`EXPLAIN SELECT i.ord, p.amount
FROM items i JOIN payments p USING (ord);`),
        table("SELECT alone · without EXPLAIN", "ord|amount", [[1,10],[1,10],[2,20]]),
        table("Illustrative plan, from the root down", "Node|Input", [["Hash Join","i.ord = p.ord"],["  Seq Scan","items i"],["  Hash","Build from the node below"],["    Seq Scan","payments p"]]),
        "The Hash node builds from payments. The join probes it with items."
      ),
      example("Predict the join size before tuning", "How many joined rows does each key contribute? Compare that prediction with the join node in an execution plan.",
        table("items", "ord|line", [[1,1],[1,2],[2,1]]),
        table("payments", "ord|pay", [[1,7],[1,8],[1,9],[2,10]]),
        sql(`SELECT ord, COUNT(*) AS joined_rows
FROM items JOIN payments USING (ord)
GROUP BY ord ORDER BY ord;`),
        table("Matching rows before GROUP BY", "ord|line|pay", [[1,1,7],[1,1,8],[1,1,9],[1,2,7],[1,2,8],[1,2,9],[2,1,10]]),
        table("Result", "ord|joined_rows", [[1,6],[2,1]]),
        "The join produces seven rows before aggregation. Order 1 contributes 2 × 3. Switching algorithms cannot remove the six combinations. If the report needs one total per order, aggregate each input first."
      )
    )
  ]),
  chapter("analytics", "Retention, Funnels, Cohorts, and Rolling Metrics", "Define the population, time windows, and reporting dates before writing SQL.", [
    lesson("cohorts", "GENERATE_SERIES, Calendar Spines, and Zero Filling", "Essential", [1040,121],
      "Build a complete calendar before calculating row-based calendar metrics.",
      [
        table("Quick reference", "SQL|What it does", [["GENERATE_SERIES(start, stop, step)","Create a complete sequence of reporting dates."],["LEFT JOIN","Keep dates even when the daily summary has no match."],["COALESCE(revenue, 0)","Report zero on missing days if that is the business rule."]]),
        "GENERATE_SERIES(start, stop, step) produces one row per step and includes the stop if reached exactly. Use those rows as the left side of a join.",
        "A function in FROM can return a table. AS g(day) names that table g and its output column day. A calendar spine is a complete list of reporting dates.",
        table("GENERATE_SERIES(1, 5, 2)", "value", [[1],[3],[5]]),
        "Cast each result to date. For one row per store and day, cross join stores with the calendar. Fill missing amounts with zero only when absence means no sales."
      ],
      example("Create three dates", "Which calendar dates should appear even when no events arrive?",
        table("GENERATE_SERIES arguments", "start|stop|step", [["2025-03-01","2025-03-03","1 day"]]),
        sql(`SELECT g.day::date AS day
FROM GENERATE_SERIES(DATE '2025-03-01', DATE '2025-03-03',
                     INTERVAL '1 day') AS g(day)
ORDER BY day;`),
        table("GENERATE_SERIES before the date cast", "Local midnight", [["2025-03-01 00:00:00"],["2025-03-02 00:00:00"],["2025-03-03 00:00:00"]]),
        table("Result", "day", [["2025-03-01"],["2025-03-02"],["2025-03-03"]])
      ),
      example("Compute a three-day rolling sum with missing dates", "Record zero revenue on dates with no receipts. Use a calendar that starts early enough to cover the reporting window.",
        table("GENERATE_SERIES arguments", "start|stop|step", [["2025-03-01","2025-03-04","1 day"]]),
        table("receipts", "received_day|amount", [["2025-03-01",10],["2025-03-03",3],["2025-03-03",4],["2025-03-04",2]]),
        sql(`WITH calendar AS (
    SELECT g.d::date AS day
    FROM GENERATE_SERIES(DATE '2025-03-01', DATE '2025-03-04', INTERVAL '1 day') AS g(d)
), daily AS (
    SELECT received_day AS day, COUNT(*) AS receipts, SUM(amount) AS revenue FROM receipts
    GROUP BY received_day
)
SELECT c.day, COALESCE(s.receipts, 0) AS observed_receipts,
       COALESCE(s.revenue, 0) AS revenue,
       SUM(COALESCE(s.revenue, 0)) OVER (
           ORDER BY c.day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS rolling_revenue
FROM calendar c LEFT JOIN daily s USING (day)
ORDER BY c.day;`),
        table("calendar", "day", [["2025-03-01"],["2025-03-02"],["2025-03-03"],["2025-03-04"]]),
        table("daily", "day|receipts|revenue", [["2025-03-01",1,10],["2025-03-03",2,7],["2025-03-04",1,2]]),
        table("LEFT JOIN before COALESCE and the rolling sum", "day|receipts|revenue", [["2025-03-01",1,10],["2025-03-02",null,null],["2025-03-03",2,7],["2025-03-04",1,2]]),
        table("Result · daily counts and rolling revenue", "day|observed_receipts|revenue|rolling_revenue", [["2025-03-01",1,10,10],["2025-03-02",0,0,10],["2025-03-03",2,7,17],["2025-03-04",1,2,9]]),
        "Here the observation period begins on March 1, so early rows use the available dates. For a reporting slice of a longer history, calculate the window before filtering the output dates."
      )
    ),
    lesson("lateral", "LATERAL and Per-Row Expansion", "Standard", [1054],
      "Supply each input row to a function or subquery and decide whether to keep empty results.",
      [
        table("The right side returns no rows", "Join|Effect", [["CROSS JOIN LATERAL","The left row disappears."],["LEFT JOIN LATERAL ... ON TRUE","Keep the left row with missing right fields. ON TRUE permits every generated match."]]),
        "LATERAL lets the right side of a join read columns from the row on its left. One input row can generate zero, one or many matches.",
        "A positive step cannot reach a smaller stop. That yields no generated rows."
      ],
      example("Generate one row per seat", "Show a seat number for each ticket, preserving orders with zero tickets.",
        table("orders", "id|tickets", [[1,2],[2,0],[3,1]]),
        sql(`SELECT o.id, s.seat
FROM orders o
LEFT JOIN LATERAL GENERATE_SERIES(1, o.tickets) AS s(seat) ON TRUE
ORDER BY o.id, s.seat;`),
        table("GENERATE_SERIES per order before LEFT JOIN", "id|tickets|Generated seats|Rows generated", [[1,2,"1, 2",2],[2,0,"None",0],[3,1,"1",1]]),
        table("Result", "id|seat", [[1,1],[1,2],[2,null],[3,1]]),
        "The function uses a different upper bound for each order. A cross join would omit order 2."
      )
    ),
    lesson("growth", "Period Joins for MoM and YoY Growth", "Essential", [50,88],
      "Match the exact comparison period even when a series skips months.",
      [
        table("Quick reference", "SQL|What it does", [["month - INTERVAL '1 month'","Find the previous calendar month for MoM."],["month - INTERVAL '1 year'","Find the matching month last year for YoY."],["100.0 * (current_value - prior) / NULLIF(prior, 0)","Calculate percentage growth. Missing or zero baselines yield NULL."]]),
        "Match each period to its exact previous month or year. A left join preserves observations that have no comparable period.",
        table("Growth = (current − previous) / previous", "Current|Previous|(current - previous)::numeric / NULLIF(previous, 0) as %", [[120,100,"20%"],[120,0,null],[120,null,null]]),
        "Use period starts to avoid month-end shifts. LAG can skip a missing month, so verify its date or join by the exact period.",
        input("Reporting month", "month", [["2025-04-01"]]),
        table("Previous month and previous year", "Desired period|Expression|Result", [["March 2025","month - INTERVAL '1 month'","2025-03-01 00:00"],["April 2024","month - INTERVAL '1 year'","2024-04-01 00:00"]])
      ],
      example("Monthly and annual growth with missing months", "Report both comparison values and percentage growth for April 2025 at each shop.",
        table("monthly", "shop|month|amount", [[1,"2024-04-01",80],[1,"2025-02-01",60],[1,"2025-04-01",100],[2,"2025-03-01",0],[2,"2025-04-01",40]]),
        sql(`SELECT c.shop, m.amount AS prev_month, y.amount AS prev_year,
       100.0 * (c.amount - m.amount) / NULLIF(m.amount, 0) AS mom_pct,
       100.0 * (c.amount - y.amount) / NULLIF(y.amount, 0) AS yoy_pct
FROM monthly c
LEFT JOIN monthly m ON m.shop = c.shop AND m.month = c.month - INTERVAL '1 month'
LEFT JOIN monthly y ON y.shop = c.shop AND y.month = c.month - INTERVAL '1 year'
WHERE c.month = DATE '2025-04-01' ORDER BY c.shop;`),
        table("April 2025 after both period joins", "shop|c.amount|March 2025|April 2024|MoM denominator|YoY denominator", [[1,100,null,80,null,80],[2,40,0,null,null,null]]),
        table("Result", "shop|prev_month|prev_year|mom_pct|yoy_pct", [[1,null,80,null,25],[2,0,null,null,null]]),
        "February cannot stand in for March. Shop 1 still has a valid annual comparison of 20 / 80 = 25%. Shop 2 grew by 40 units from zero, with no defined percentage."
      )
    ),
    lesson("active", "Daily and Rolling Distinct Users", "Standard", [130],
      "Count each person once across overlapping days without adding daily unique counts.",
      [
        table("Quick reference", "SQL|What it does", [["COUNT(DISTINCT uid)","Count each user once within the selected window."],["visited = day","Limit activity to the reporting date."],["visited BETWEEN day - 1 AND day","Include the reporting date and the previous day."]]),
        "Join each reporting day to activity in its window and count distinct user IDs. Include six earlier days for a seven-day window.",
        input("Reporting window", "start_day|end_day", [["May 4","May 10"]]),
        table("Daily and weekly inclusion", "Date|Daily count|Weekly count", [["May 3","Excluded","Excluded"],["May 4","Excluded","Included"],["May 10","Included","Included"]])
      ],
      example("Two-day active audience", "Report daily and trailing two-day users for each report date, including the current day.",
        table("calendar", "day", [["2025-05-02"],["2025-05-03"]]),
        table("visits", "uid|visited", [[1,"2025-05-01"],[1,"2025-05-02"],[1,"2025-05-02"],[2,"2025-05-02"]]),
        sql(`WITH daily AS (SELECT DISTINCT uid, visited FROM visits)
SELECT c.day, COUNT(DISTINCT uid) FILTER (WHERE visited = c.day) AS dau,
       COUNT(DISTINCT uid) AS two_day_users
FROM calendar c LEFT JOIN daily d ON d.visited BETWEEN c.day - 1 AND c.day
GROUP BY c.day ORDER BY c.day;`),
        table("daily · one visit per user and date", "uid|visited", [[1,"2025-05-01"],[1,"2025-05-02"],[2,"2025-05-02"]]),
        table("Window join before counting", "day|uid|visited|Counts toward DAU?", [["2025-05-02",1,"2025-05-01",false],["2025-05-02",1,"2025-05-02",true],["2025-05-02",2,"2025-05-02",true],["2025-05-03",1,"2025-05-02",false],["2025-05-03",2,"2025-05-02",false]]),
        table("Result", "day|dau|two_day_users", [["2025-05-02",2,2],["2025-05-03",0,2]]),
        "May 1 and 2 have daily counts 1 and 2. Their union contains only users 1 and 2. May 3 has no new visits but both users remain in its lookback window.",
        recap("Count each user once per reporting window", "Method|May 2|May 3", [["COUNT(DISTINCT uid) on the day",2,0],["COUNT(DISTINCT uid) over two days",2,2]])
      )
    ),
    lesson("cohort-age", "Calendar Cohorts and Month Offsets", "Standard", [1024],
      "Align customers by time since signup, even across a year boundary.",
      [
        table("Quick reference", "SQL|What it does", [["DATE_TRUNC('month', joined)","Assign the signup cohort."],["12 * year_difference + month_difference","Count calendar months since signup across year boundaries."],["COUNT(DISTINCT id)","Count each member once per cohort and age."]]),
        "A cohort groups people by a shared starting period. Month age counts calendar boundaries crossed since signup.",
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
        table("Joined rows and month age", "id|joined|day|cohort|age", [[1,"2024-12-31","2025-01-01","2024-12-01",1],[1,"2024-12-31","2025-01-05","2024-12-01",1],[2,"2024-12-04","2024-12-20","2024-12-01",0],[2,"2024-12-04","2025-01-03","2024-12-01",1]]),
        table("Result", "cohort|age|active", [["2024-12-01",0,1],["2024-12-01",1,2]]),
        "Member 1 has two January events. COUNT(DISTINCT id) counts that member once in January.",
        recap("December 2024 signup · January 2025 activity", "Part|Arithmetic|Result", [["Year difference","12 × (2025 − 2024)",12],["Month difference","1 − 12",-11],["Age in months","12 − 11",1]])
      )
    ),
    lesson("retention", "Cohort Eligibility and Retention Windows", "Essential", [102],
      "Choose the population, return event, observation window, and counting unit.",
      [
        table("Three different return rules", "Rule|Qualifying offset in days", [["On Day 7","7 only"],["Within the next seven days","1 through 7"],["On or after Day 7","7 or later, up to the reporting cutoff"]]),
        "Day 7 retention counts people active exactly seven days after signup. Include only cohorts whose return day has been observed.",
        "Count a person once even if they return repeatedly. For several horizons sharing a denominator, require enough history for the longest one."
      ],
      example("Compute mature Day-7 retention", "For each eligible cohort, count members who returned exactly seven calendar days after signup.",
        table("signups", "user_id|signup_day", [[1,"2025-06-01"],[2,"2025-06-01"],[3,"2025-06-02"],[4,"2025-06-03"]]),
        table("activity", "user_id|active_day", [[1,"2025-06-01"],[1,"2025-06-08"],[1,"2025-06-08"],[1,"2025-06-10"],[2,"2025-06-01"],[2,"2025-06-07"],[3,"2025-06-09"]]),
        table("Report cutoff", "data_through", [["2025-06-09"]]),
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
        table("Eligibility test", "user_id|signup_day|signup_day + 7|Eligible?", [[1,"2025-06-01","2025-06-08",true],[2,"2025-06-01","2025-06-08",true],[3,"2025-06-02","2025-06-09",true],[4,"2025-06-03","2025-06-10",false]]),
        table("flags", "user_id|signup_day|returned_d7", [[1,"2025-06-01",true],[2,"2025-06-01",false],[3,"2025-06-02",true]]),
        table("Result", "signup_day|returned|eligible", [["2025-06-01",1,2],["2025-06-02",1,1]]),
        recap("Day 7 retention · returned::numeric / eligible", "signup_day|returned|eligible|Rate", [["2025-06-01",1,2,"50%"],["2025-06-02",1,1,"100%"]]),
        "EXISTS counts a returning member once, even when several events match. The cutoff applies to the target date."
      )
    ),
    lesson("funnel", "Ordered Event Matching and LATERAL Joins", "Standard", [101],
      "Match each funnel step relative to the preceding qualifying event.",
      [
        table("Quick reference", "SQL|What it does", [["MIN(event_at)","Filter to views first, then find each user’s earliest view."],["LEFT JOIN LATERAL","Find the earliest qualifying next event for that user."],["event_at > cart_at AND event_at < viewed_at + INTERVAL '1 hour'","Require a later purchase before the original deadline."]]),
        "LATERAL lets a subquery in FROM use columns from the row on its left. LEFT JOIN LATERAL ... ON TRUE preserves that row when no result matches.",
        table("First qualifying event at each step", "Event|Time|Decision", [["View","09:00","Start the clock"],["Purchase","09:02","Too early"],["Cart","09:10","First valid cart"],["Purchase","09:20","Valid purchase"]]),
        "Anchor the deadline to the required step. For a strict sequence, require each next time to be greater than the previous one.",
        table("Use a consistent counting unit", "Transition|Numerator|Denominator", [["View to cart","Units reaching a valid cart","Units reaching a view"],["Cart to payment","Units reaching a valid payment","Units reaching a valid cart"]]),
        "MIN over zero qualifying events returns one NULL value. The next comparison then becomes unknown. Keep the same counting unit throughout a path, such as one user or one session."
      ],
      example("Measure conversion after each user’s first view", "Find a cart and purchase in order within one hour of the first view. Require strictly increasing timestamps.",
        table("events", "user_id|kind|event_at", [[1,"view","2025-06-01 09:00:00"],[1,"cart","2025-06-01 09:10:00"],[1,"purchase","2025-06-01 09:30:00"],[2,"view","2025-06-01 09:05:00"],[2,"cart","2025-06-01 09:20:00"],[2,"purchase","2025-06-01 10:05:00"],[3,"purchase","2025-06-01 09:04:00"],[3,"view","2025-06-01 09:08:00"]]),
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
        table("first_view", "user_id|viewed_at", [[1,"2025-06-01 09:00:00"],[2,"2025-06-01 09:05:00"],[3,"2025-06-01 09:08:00"]]),
        table("After the cart lookup · check purchases against the original deadline", "user_id|cart_at|Exclusive cutoff|Purchase test", [[1,"2025-06-01 09:10","2025-06-01 10:00","Inside window"],[2,"2025-06-01 09:20","2025-06-01 10:05","Exactly at cutoff"],[3,null,"2025-06-01 10:08","No qualifying cart"]]),
        table("Result", "user_id|viewed_at|cart_at|paid_at", [[1,"2025-06-01 09:00:00","2025-06-01 09:10:00","2025-06-01 09:30:00"],[2,"2025-06-01 09:05:00","2025-06-01 09:20:00",null],[3,"2025-06-01 09:08:00",null,null]]),
        recap("Count non-NULL timestamps in the result", "COUNT(viewed_at)|COUNT(cart_at)|COUNT(paid_at)", [[3,2,1]]),
        "User 2 purchases exactly at the excluded upper bound. User 3 purchases before viewing and has no cart."
      )
    )
  ]),
  chapter("metrics", "Experiment and Business Metrics", "Make counting units, attribution windows, and denominators explicit.", [
    lesson("business-metrics", "Metric Grain, Distinct Counts, and Safe Denominators", "Essential", [118],
      "Define numerator and denominator at the same entity and reporting grain.",
      [
        table("Quick reference", "SQL|What it does", [["EXISTS","Flag each order once, even with repeated cancellations."],["COUNT(order_id) FILTER (WHERE is_cancelled)","Count cancelled orders."],["NULLIF(COUNT(order_id), 0)","Leave the rate undefined for markets without orders."]]),
        "Define the unit being counted. The numerator counts qualifying units. The denominator counts all eligible units. Both must use the same unit.",
        input("orders", "order_id|status", [[11,"cancelled"],[12,"completed"]]),
        input("items", "order_id|line_id", [[11,1],[11,2],[11,3],[12,4]]),
        table("How does the counting unit affect the cancellation rate?", "Unit|Cancelled|Total|Rate", [["Orders",1,2,"50%"],["Items",3,4,"75%"]])
      ],
      example("One flag per order", "Treat repeat cancellation records as one outcome.",
        table("orders", "order_id|market_id", [[11,"A"],[12,"A"],[21,"B"]]),
        table("cancellations", "order_id", [[11],[11],[11]]),
        sql(`SELECT o.order_id, o.market_id,
       EXISTS (SELECT 1 FROM cancellations c
               WHERE c.order_id = o.order_id) AS is_cancelled
FROM orders o ORDER BY o.order_id;`),
        table("Matching cancellation rows before EXISTS", "order_id|Matching rows", [[11,3],[12,0],[21,0]]),
        table("order_flags", "order_id|market_id|is_cancelled", [[11,"A",true],[12,"A",false],[21,"B",false]])
      ),
      example("Report cancellations by market", "Include all markets. Count each order at most once even if it has repeated cancellation events.",
        table("markets", "market_id", [["A"],["B"],["C"]]),
        table("order_flags", "order_id|market_id|is_cancelled", [[11,"A",true],[12,"A",false],[21,"B",false]]),
        sql(`SELECT m.market_id,
       COUNT(o.order_id) FILTER (WHERE o.is_cancelled)::numeric
           / NULLIF(COUNT(o.order_id), 0) AS cancellation_rate
FROM markets m LEFT JOIN order_flags o USING (market_id)
GROUP BY m.market_id
ORDER BY m.market_id;`),
        table("Counts before division", "market_id|Cancelled orders|Known order IDs|NULLIF denominator", [["A",1,2,2],["B",0,1,1],["C",0,0,null]]),
        table("Final metrics including a market with no orders", "market_id|cancellation_rate", [["A",0.5],["B",0],["C",null]]),
        "Market A contributes one cancelled order to the numerator, even though the source contains three cancellation events. Market C stays in the result with an undefined rate."
      )
    ),
    lesson("attribution", "Attribution Windows and Conversion Flags", "Standard", [61],
      "Translate event history into one outcome per eligible assignment.",
      [
        table("Quick reference", "SQL|What it does", [["o.placed >= a.assigned","Include orders on the assignment date."],["placed < assigned + INTERVAL '7 days'","Exclude orders at or after the end of the seven-day window."],["EXISTS","Count a user as converted once if any order qualifies."]]),
        "Credit an event only when its user and timestamp match the assignment window. EXISTS gives one flag even for repeated purchases.",
        input("Attribution window", "assigned|exclusive end", [["2025-04-01 09:00","2025-04-08 09:00"]]),
        table("order_at >= assigned AND order_at < assigned + INTERVAL '7 days'", "Order time|Credited?", [["Apr 1, 08:59","No"],["Apr 1, 09:00","Yes"],["Apr 8, 09:00","No"]]),
        "If the analysis requires complete windows, exclude assignments whose window extends past the observation cutoff.",
        table("The same seven-day window at two precisions", "Input|Include|Exclude", [["Dates","Registration through day 6","Day 7 onward"],["Timestamps","Assignment instant onward","Assignment plus 7 days and beyond"]])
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
        table("Check the observation cutoff before counting conversions", "uid|Exclusive end|Complete by April 10?|Orders in window", [[1,"2025-04-08",true,2],[2,"2025-04-08",true,0],[3,"2025-04-12",false,"Excluded"],[4,"2025-04-10",true,0]]),
        table("Result", "uid|converted", [[1,true],[2,false],[4,false]]),
        "User 1 converts once. User 2 purchases exactly at the excluded endpoint. User 3 is still in the observation window and is excluded even though they purchased. User 4 stays in the denominator. Conversion is 1/3."
      )
    ),
    lesson("experiments", "Assignment Grain and Event Attribution", "Standard", [114],
      "Convert an experiment’s event log into one outcome row per assigned unit.",
      [
        table("Quick reference", "SQL|What it does", [["LEFT JOIN ... ON","Keep every assignment and match only eligible events."],["MAX(CASE WHEN ... THEN 1 ELSE 0 END)","Reduce multiple purchases to one conversion flag per user."],["AVG(converted::numeric)","Compute the share of assigned users who converted."]]),
        "An assignment links a user to an experiment group, called a variant. Summarize events to one outcome per assigned user before comparing variants.",
        "Keep users with no purchases in the denominator. Filtering events in WHERE can drop those users."
      ],
      example("Build the user-level outcomes", "Count tickets and flag purchases within seven days of assignment. Every assignment is unique.",
        table("assignments", "uid|variant|assigned", [[1,"A","2025-04-01"],[2,"A","2025-04-01"],[3,"B","2025-04-01"],[4,"B","2025-04-01"]]),
        table("events", "uid|kind|ts", [[1,"purchase","2025-04-02"],[1,"purchase","2025-04-02"],[1,"ticket","2025-04-02"],[3,"purchase","2025-04-03"],[3,"ticket","2025-04-03"],[3,"ticket","2025-04-03"],[3,"ticket","2025-04-03"],[4,"purchase","2025-04-09"]]),
        sql(`SELECT a.uid, a.variant,
       MAX(CASE WHEN e.kind = 'purchase' THEN 1 ELSE 0 END) AS converted,
       COUNT(*) FILTER (WHERE e.kind = 'ticket') AS support_tickets
FROM assignments a LEFT JOIN events e
  ON e.uid = a.uid AND e.ts >= a.assigned
 AND e.ts < a.assigned + INTERVAL '7 days'
GROUP BY a.uid, a.variant ORDER BY a.uid;`),
        table("LEFT JOIN after the assignment window test", "uid|variant|kind|ts|Purchase flag", [[1,"A","purchase","2025-04-02",1],[1,"A","purchase","2025-04-02",1],[1,"A","ticket","2025-04-02",0],[2,"A",null,null,0],[3,"B","purchase","2025-04-03",1],[3,"B","ticket","2025-04-03",0],[3,"B","ticket","2025-04-03",0],[3,"B","ticket","2025-04-03",0],[4,"B",null,null,0]]),
        table("user_outcomes", "uid|variant|converted|support_tickets", [[1,"A",1,1],[2,"A",0,0],[3,"B",1,3],[4,"B",0,0]]),
        "Here events has one row per action. The time bounds in ON keep assignments with no eligible event."
      ),
      example("Compare conversion and support volume by assigned variant", "For each variant, report the number of assigned users, conversion rate and mean support tickets per user.",
        table("user_outcomes", "uid|variant|converted|support_tickets", [[1,"A",1,1],[2,"A",0,0],[3,"B",1,3],[4,"B",0,0]]),
        sql(`SELECT variant, COUNT(*) AS assigned,
       AVG(converted::numeric) AS conversion,
       AVG(support_tickets::numeric) AS tickets_per_user
FROM user_outcomes GROUP BY variant
ORDER BY variant;`),
        table("Totals used by each average", "variant|Assigned users|SUM(converted)|SUM(support_tickets)", [["A",2,1,1],["B",2,1,3]]),
        table("Variant-level measurements", "variant|assigned|conversion|tickets_per_user", [["A",2,0.5,0.5],["B",2,0.5,1.5]]),
        "Conversion is equal in this data. The support guardrail differs. Reporting these values is the aggregation step. Estimating uncertainty or significance requires a separate statistical analysis.",
        recap("From user outcomes to variant means", "SQL expression|Variant A|Variant B", [["AVG(converted::numeric)","(1 + 0) / 2 = 0.5","(1 + 0) / 2 = 0.5"],["AVG(support_tickets::numeric)","(1 + 0) / 2 = 0.5","(3 + 0) / 2 = 1.5"]])
      )
    ),
    lesson("allocation", "Proportional Allocation and Rounding", "Optional", [131],
      "Distribute a fixed total across lines and preserve every cent.",
      [
        table("Quick reference", "SQL|What it does", [["price::numeric / SUM(price) OVER ()","Find each line’s share of total price."],["FLOOR(q)","Assign whole cents without exceeding the quota."],["ROW_NUMBER() OVER (...)","Award leftover cents by decreasing fractional remainder and then by ID."]]),
        "Each exact quota equals total cents × line weight / total weight. FLOOR(x) returns the greatest integer no larger than x. Use it to assign whole cents first.",
        input("Allocation inputs", "line_id|price|total_cents", [[1,3,10],[2,5,10]]),
        table("total_cents::numeric * price / SUM(price) OVER ()", "line_id|Calculation|Quota", [[1,"10.0 × 3 / 8",3.75],[2,"10.0 × 5 / 8",6.25]]),
        table("From exact quota to whole cents", "Expression|Whole cents|Remainder", [["FLOOR(3.75)",3,0.75],["FLOOR(6.25)",6,0.25]]),
        "Assign leftover cents in descending remainder order. Break ties with the line ID. Check that allocated cents sum to the original total.",
        "For several sales, partition each sum and ranking by sale ID. Otherwise one sale can receive another sale’s remainder."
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
        table("quotas and ranked · before distributing the last cent", "id|q|base|remaining|pos", [[1,"3⅓",3,1,1],[2,"3⅓",3,1,2],[3,"3⅓",3,1,3]]),
        table("Result", "id|cents", [[1,4],[2,3],[3,3]]),
        "Rounding each 3.33 independently would allocate only 9 cents. All remainders tie, so line 1 gets the extra cent. For many orders, partition all three windows by order ID."
      )
    )
  ]),
  chapter("engineering", "Data Engineering SQL Patterns", "Build repeatable transformations and preserve history.", [
    lesson("quality", "Business Keys, Deterministic Deduplication, and Data Checks", "Essential", [105,1059],
      "Define what makes two rows duplicates and decide which version survives.",
      [
        table("Quick reference", "SQL|What it does", [["LOWER(TRIM(email))","Create a consistent comparison key."],["GROUP BY ... HAVING COUNT(*) > 1","Find repeated keys."],["ROW_NUMBER() OVER (...)","Rank records within each key so a stable rule chooses the survivor."]]),
        "A business key identifies one entity across repeated imports. Normalize that key before grouping duplicates or choosing a surviving row.",
        table("Normalized email key", "Raw email|Key|Action", [[" Ada@X ","ada@x","Compare timestamps"],["ada@x","ada@x","Resolve ties by ID"],["   ",null,"Separate for review"]]),
        "To flag duplicates, group by the key and keep counts above one. To retain a full record, use ROW_NUMBER with a stable tie-breaker."
      ],
      example("Count collisions before removing duplicates", "Which normalized contacts appear more than once?",
        table("contacts", "id|email", [[1," A@x "],[2,"a@x"],[3," "],[4,"b@x"]]),
        sql(`SELECT LOWER(TRIM(email)) AS email_key, COUNT(*) AS copies
FROM contacts WHERE TRIM(email) <> ''
GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1
ORDER BY email_key;`),
        table("Normalize before grouping", "id|LOWER(TRIM(email))|Keep?", [[1,"a@x",true],[2,"a@x",true],[3,"''",false],[4,"b@x",true]]),
        table("Group counts before HAVING", "email_key|copies", [["a@x",2],["b@x",1]]),
        table("Result", "email_key|copies", [["a@x",2]])
      ),
      example("Retain the latest contact version by normalized email", "Keep the latest usable email per normalized key. Exclude blank and missing keys. The higher ID wins a time tie.",
        table("contact_import", "row_id|email|ingested_at", [[12," A@example.com ","10:00"],[19,"a@example.com","10:00"],[33,"b@example.com","11:00"],[40,"  ","12:00"]]),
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
        table("normalized · before removing missing keys", "row_id|email_key|ingested_at", [[12,"a@example.com","10:00"],[19,"a@example.com","10:00"],[33,"b@example.com","11:00"],[40,null,"12:00"]]),
        table("Intermediate ranked rows", "row_id|email_key|ingested_at|rn", [[12,"a@example.com","10:00",2],[19,"a@example.com","10:00",1],[33,"b@example.com","11:00",1]]),
        table("Result", "row_id|email_key", [[19,"a@example.com"],[33,"b@example.com"]]),
        "Rows 19 and 33 survive. Check source and target row counts and business totals at the same grain when reconciling a load. Equal totals can still hide missing or duplicated keys."
      )
    ),
    lesson("change-detection", "Snapshot Differences and Change Classification", "Essential", [1026],
      "Identify inserts, updates and deletes without missing NULL transitions.",
      [
        table("Quick reference", "SQL|What it does", [["FULL JOIN","Keep keys present in either snapshot."],["IS NULL on a required key","Identify a row missing from one snapshot."],["IS DISTINCT FROM","Detect a change even if an attribute is NULL."]]),
        "A snapshot records the state at one point in time. Join two complete snapshots on a unique, known key. FULL JOIN exposes missing keys. IS DISTINCT FROM detects changed attributes.",
        table("Classify each key", "Before|After|Action", [["Absent","Present","Insert"],["Present","Absent","Delete"],["NULL city","LA","Update"],["NULL city","NULL city","No change"]]),
        "A pair such as (city, tier) can be compared as one row. A missing key implies deletion only when the source is complete.",
        table("ROW(old_city, old_tier) IS DISTINCT FROM ROW(new_city, new_tier)", "old_city|old_tier|new_city|new_tier|Changed?", [[null,1,null,1,false],[null,1,null,2,true],[null,1,"LA",1,true]])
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
        table("FULL JOIN before filtering unchanged rows", "b.id|b.city|b.tier|a.id|a.city|a.tier|Decision", [[1,null,1,1,"LA",1,"Update"],[2,"NY",2,null,null,null,"Delete"],[3,null,1,3,null,1,"Skip"],[null,null,null,4,"NY",2,"Insert"]]),
        table("Result", "id|action", [[1,"update"],[2,"delete"],[4,"insert"]]),
        "Account 1 moved from NULL to LA. Account 3 has NULL on both sides and stays out. On an incremental feed, account 2 might simply have had no new event. Require an explicit delete signal there."
      )
    ),
    lesson("incremental", "Watermarks, Composite Cursors, and Idempotency", "Essential", [110],
      "Resume batches safely and make reruns converge to the same result.",
      [
        table("Quick reference", "SQL|What it does", [["(updated_at, change_id) > (last_time, last_id)","Read strictly after the saved position."],["ORDER BY updated_at, change_id","Use the same ordering for each batch."],["Checkpoint after a successful write","Retry safely by making repeated writes produce the same target state."]]),
        "A watermark records the last successful position. For ties use a unique second key. A row comparison checks the first differing field.",
        "Save the cursor after the target write succeeds. Make writes idempotent so replaying a batch leaves the same result.",
        table("Example of a retry", "Step|Target amount|Checkpoint", [["Before the batch",5,41],["Write replacement value",8,41],["Retry the same replacement",8,41],["Save checkpoint",8,42]])
      ],
      example("Resume an export inside a tied timestamp", "Read changes strictly after the last successful position, earliest first.",
        table("changes", "updated_at|change_id", [["2025-01-20 09:59:00",99],["2025-01-20 10:00:00",41],["2025-01-20 10:00:00",42],["2025-01-20 10:00:00",43],["2025-01-20 10:01:00",12]]),
        table("Last successful position", "updated_at|change_id", [["2025-01-20 10:00:00",42]]),
        sql(`SELECT updated_at, change_id
FROM changes
WHERE (updated_at, change_id) > (TIMESTAMP '2025-01-20 10:00:00', 42)
ORDER BY updated_at, change_id;`),
        table("Candidate rows with all timestamps on January 20", "updated_at|change_id|eligible", [["2025-01-20 09:59:00",99,"no"],["2025-01-20 10:00:00",41,"no"],["2025-01-20 10:00:00",42,"no"],["2025-01-20 10:00:00",43,"yes"],["2025-01-20 10:01:00",12,"yes"]]),
        table("Result", "updated_at|change_id", [["2025-01-20 10:00:00",43],["2025-01-20 10:01:00",12]]),
        "Filtering on time alone would lose change 43. Both cursor fields must be non-null and stable."
      )
    ),
    lesson("late-data", "Late Arrivals, Lookback Windows, and Backfills", "Essential", [1025],
      "Use arrival time to discover affected keys and event time to repair the right totals.",
      [
        table("Quick reference", "SQL|What it does", [["WHERE arrived = load_day","Find the business dates affected by this batch."],["JOIN affected USING (sold)","Recover the full history of those dates."],["WHERE arrived <= load_day","Rebuild each total using only data available by the cutoff."]]),
        "Arrival date identifies what changed. Business date identifies which totals to replace. A lookback rechecks recent arrivals for records missed earlier.",
        input("Report settings", "sold|arrived through", [["Apr 2","Apr 5"]]),
        table("Which sales contribute to the rebuilt total?", "Sale date|Arrival|Amount|Contribution", [["Apr 2","Apr 2",10,"Original"],["Apr 2","Apr 5",4,"Late"],["Apr 2","Apr 6",2,"Outside cutoff"]]),
        "Collect affected days and recompute each from all records available by the cutoff. Backfill older days if late rows can exceed the lookback.",
        "A backfill reruns a past period. If a correction moves between dates, repair both dates. A now-empty date may require explicit removal from the target."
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
        table("affected", "sold", [["2025-04-01"],["2025-04-05"]]),
        table("Affected sales through the cutoff", "sold|arrived|amount", [["2025-04-01","2025-04-01",30],["2025-04-01","2025-04-05",8],["2025-04-05","2025-04-05",10]]),
        table("Result", "sold|replacement", [["2025-04-01",38],["2025-04-05",10]]),
        "The late 8 belongs to April 1. Recompute 30 + 8, then replace the old total with 38."
      )
    ),
    lesson("cdc", "Change Data Capture and Versioned UPSERT", "Essential", [111],
      "Apply inserts, updates, and deletes in source order and handle repeated delivery.",
      [
        table("Quick reference", "SQL|What it does", [["ORDER BY account_id, source_seq DESC","Put the newest change first within each account."],["DISTINCT ON (account_id)","Keep only that account’s latest change."],["ON CONFLICT (id) DO UPDATE","Update an existing account only if the incoming version is newer, using a WHERE condition."]]),
        table("Decode the log", "Field|Meaning", [["account_id","Stable identity. A primary key must be unique and non-NULL."],["source_seq","Increasing version within the account. Assume no ties."],["op","I inserts, U updates, D deletes."],["deleted","A retained deletion marker is called a tombstone."]]),
        "Change data capture (CDC) records ordered operations. Compact a batch to its latest operation per key before applying it.",
        table("For one account", "Sequence|Operation|State after application", [[3,"Insert","Active"],[5,"Delete","Deleted at 5"],[4,"Late update","Ignore stale version"]]),
        "An upsert inserts a missing key or updates a matching one. Retain each deletion marker and sequence so an older replay cannot reverse it.",
        table("PostgreSQL upsert", "Clause|Purpose", [["INSERT INTO ... SELECT","Supply proposed rows from the batch."],["ON CONFLICT (id) DO UPDATE","Update an existing unique ID."],["SET ... = EXCLUDED.seq","Read the incoming sequence."],["WHERE EXCLUDED.seq > t.seq","Apply only newer versions."],["RETURNING","Show rows that actually changed."]]),
        "For a report of active rows, remove deletes after selecting the latest operation. Removing deletes first can bring an old value back."
      ],
      example("Build the application batch from a CDC log", "Keep the latest full-image change for each account. Preserve operation D so the applying stage sees the deletion.",
        table("account_events", "account_id|source_seq|op|balance", [[1,1,"I",20],[1,2,"U",25],[2,1,"I",50],[2,2,"D",null],[3,1,"D",null],[3,2,"I",10]]),
        sql(`SELECT DISTINCT ON (account_id) account_id, source_seq, op, balance
FROM account_events
ORDER BY account_id, source_seq DESC;`),
        table("Latest operation after batch compaction", "account_id|events in source order|latest op|intended effect", [[1,"I(20), U(25)","U","write 25"],[2,"I(50), D","D","apply deletion"],[3,"D, I(10)","I","write 10"]]),
        table("Result", "account_id|source_seq|op|balance", [[1,2,"U",25],[2,2,"D",null],[3,2,"I",10]]),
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
        table("Compare versions before writing", "id|Current seq|Incoming seq|Action", [[1,9,8,"Skip stale update"],[2,3,5,"Update deletion flag"],[3,null,1,"Insert"]]),
        table("Result", "id|seq|deleted", [[2,5,true],[3,1,false]]),
        "The stale row is skipped. Replaying the same batch changes nothing. This write example requires a writable database. Exercises run read-only."
      )
    ),
    lesson("scd", "SCD Type 2, NULL-Safe Comparisons, and Temporal Joins", "Essential", [112,109],
      "Preserve historical versions, detect changes, and join facts to the version valid at event time.",
      [
        table("Quick reference", "SQL|What it does", [["IS DISTINCT FROM","Find a changed attribute, including a change to or from NULL."],["valid_to IS NULL","Identify the current version."],["purchased_at >= valid_from AND (purchased_at < valid_to OR valid_to IS NULL)","Select the version active when the purchase occurred."]]),
        "A slowly changing dimension (SCD) stores descriptive attributes such as a region. Type 1 overwrites the old value. Type 2 closes the old interval and creates a new row at the same instant.",
        "An open version has a NULL end date. Compare incoming attributes with that version. Overlapping versions can match a fact twice, while a gap leaves it unmatched."
      ],
      example("Identify new customer versions", "Which customers need a version if the incoming region is new or changed?",
        table("snapshot", "id|region", [[1,"West"],[2,null],[3,"North"]]),
        table("history", "id|region|valid_to", [[1,"East",null],[2,null,null]]),
        sql(`SELECT s.id
FROM snapshot s LEFT JOIN history h
  ON s.id = h.id AND h.valid_to IS NULL
WHERE h.id IS NULL OR s.region IS DISTINCT FROM h.region
ORDER BY s.id;`),
        table("LEFT JOIN before WHERE", "s.id|s.region|h.id|h.region|Keep?", [[1,"West",1,"East",true],[2,null,2,null,false],[3,"North",null,null,true]]),
        table("Result", "id", [[1],[3]])
      ),
      example("Find the customer region at purchase time", "Return each purchase with the customer region valid at the purchase timestamp, preserving purchases whose dimension version has not arrived.",
        table("customer_dim", "customer_id|region|valid_from|valid_to", [[7,"East","2025-01-01","2025-07-01"],[7,"West","2025-07-01",null]]),
        table("purchases", "purchase_id|customer_id|purchased_at", [[101,7,"2025-06-30"],[102,7,"2025-07-01"],[103,9,"2025-07-01"]]),
        sql(`SELECT f.purchase_id, f.customer_id, f.purchased_at::date AS purchase_day, d.region
FROM purchases f LEFT JOIN customer_dim d
  ON f.customer_id = d.customer_id
 AND f.purchased_at >= d.valid_from
 AND (d.valid_to IS NULL OR f.purchased_at < d.valid_to)
ORDER BY f.purchase_id;`),
        table("Check each candidate interval", "purchase_id|region|At or after start?|Before end or open?|Match?", [[101,"East",true,true,true],[101,"West",false,true,false],[102,"East",true,false,false],[102,"West",true,true,true],[103,null,null,null,false]]),
        table("Result at the history boundary", "purchase_id|customer_id|purchase_day|region", [[101,7,"2025-06-30","East"],[102,7,"2025-07-01","West"],[103,9,"2025-07-01",null]]),
        "The exclusive end prevents the July 1 purchase from matching both versions. If a correction arrives inside a historical interval, a backfill may need to split the interval and revalidate affected fact matches.",
        recap("What happens after a July move?", "Question|Type 1|Type 2", [["Region on a June sale","Current region","June region"],["Which row is current?","Only row","Open end, valid_to IS NULL"]])
      )
    ),
    lesson("json-fields", "JSONB Fields, Text and Type Conversion", "Standard", [1055],
      "Read nested object fields and distinguish JSON values from SQL text.",
      [
        table("Quick reference", "SQL|What it does", [["payload -> 'offer'","Read a nested JSONB value."],["payload -> 'offer' ->> 'price'","Read the scalar as SQL text."],["(payload -> 'offer' ->> 'price')::numeric","Convert numeric text to a number."]]),
        "JSON represents objects with named keys and arrays with ordered elements. PostgreSQL stores JSONB as a structured value. Keep nested objects intact until you reach the field you want.",
        input("Input JSONB", "p", [["{\"info\":{\"qty\":\"02\",\"ok\":true}}"]]),
        table("Read fields from p", "Expression|Meaning|Result", [["p -> 'info'","Read a JSON value and keep its structure.","{\"qty\":\"02\",\"ok\":true}"],["p -> 'info' ->> 'qty'","Read a scalar as SQL text.","02"],["(p -> 'info' ->> 'qty')::int","Convert digits into a number.",2],["(p -> 'info' ->> 'ok')::boolean","Convert the text true to a Boolean value.",true],["p ->> 'missing'","An absent field returns SQL NULL.",null]]),
        "Cast only values that follow the expected format. A missing field stays NULL. A malformed number can raise an error."
      ],
      example("Read a nested price", "Show unit prices as numbers, including products without a price.",
        table("catalog", "id|payload", [[1,"{\"offer\":{\"price\":\"12.50\"}}"],[2,"{}"]]),
        sql(`SELECT id, (payload -> 'offer' ->> 'price')::numeric AS price
FROM catalog ORDER BY id;`),
        table("Read the nested value before casting", "id|payload -> 'offer'|price as text", [[1,"{\"price\":\"12.50\"}","12.50"],[2,null,null]]),
        table("Result", "id|price", [[1,12.5],[2,null]])
      )
    ),
    lesson("json", "JSONB_ARRAY_ELEMENTS and LATERAL Joins", "Optional", [132],
      "Turn nested payloads into typed records while preserving empty parents.",
      [
        table("Quick reference", "SQL|What it does", [["payload -> 'lines'","Read the JSONB array."],["JSONB_ARRAY_ELEMENTS(...)","Expand the array into one row per element."],["LEFT JOIN LATERAL ... ON TRUE","Keep the parent even if there are no elements."]]),
        "JSONB_ARRAY_ELEMENTS(array) returns one row per array element and no rows for an empty array. AS x(line) names the output column line.",
        input("Input JSONB", "payload", [["{\"lines\":[{\"qty\":2}]}"]]),
        table("Expand the lines array and read its quantity", "Expression|Meaning|Result", [["payload -> 'lines'","Read a JSON array","[{\"qty\":2}]"],["jsonb_array_elements(lines)","Emit one row per element","{\"qty\":2}"],["line ->> 'qty'","Get the field as text","\"2\""],["(line ->> 'qty')::int","Convert text to an integer",2]]),
        "Use LEFT JOIN LATERAL to preserve a parent with an empty array. Count the child value to exclude its NULL placeholder.",
        table("Keep parents while filtering children", "Where the test goes|What survives", [["ON (x.line ->> 'active')::boolean","All parents, only qualifying children."],["WHERE (x.line ->> 'active')::boolean","Only parents with qualifying children."]])
      ],
      example("Units in a nested order", "Each payload has a lines array of objects with integer quantities. Include empty orders.",
        table("inbox", "id|payload", [[1,"{\"lines\":[{\"qty\":2},{\"qty\":3}]}"],[2,"{\"lines\":[]}"]]),
        sql(`SELECT i.id, COUNT(x.line) AS line_count,
       COALESCE(SUM((x.line ->> 'qty')::int), 0) AS units
FROM inbox i
LEFT JOIN LATERAL jsonb_array_elements(i.payload -> 'lines') AS x(line)
  ON TRUE
GROUP BY i.id ORDER BY i.id;`),
        table("After LEFT JOIN LATERAL", "id|line|qty", [[1,"{\"qty\":2}",2],[1,"{\"qty\":3}",3],[2,null,null]]),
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
  "select": [7,9,68,165,157],
  "distinct": [99,145,170,174,147,155,162],
  "predicates": [48,165,174],
  "nulls": [48,146,174,106],
  "case": [36,83],
  "arithmetic": [21,74,83,84,148,171],
  "expressions": [83],
  "cleanup": [106,146],
  "strings": [13,106,146],
  "dates": [6,10,15,38,60,74,82,145,164],
  "periods": [6,10,15,151],
  "timezone": [128],
  "join-types": [9,34,47,56,69,72,73,75,77,81,95,144,147,156,159,160],
  "join-filter": [29,44,69,75,81,137,138,164,177],
  "self-join": [144,160,95],
  "unique-pairs": [34,56,77,140],
  "intervals": [156,177,161],
  "overlapping-intervals": [90,124],
  "cross-join": [58],
  "full-join": [115],
  "groups": [6,7,8,9,17,20,21,22,40,45,66,68,70,75,99,136,139,144,145,146,170,176],
  "count": [8,29,75,99,145,160,174],
  "sum": [10,20,21,32,72,84,150,153,156,168],
  "min": [6,17,79],
  "totals": [6,10,17,32,74,150,100],
  "having": [7,8,22,66,70,75,145,147,166,170],
  "count-join": [29,69,75,136,138,164,169],
  "with-basics": [22,176],
  "two-stage": [139,161,170,176],
  "ratios": [13,25,29,47,48,71,74,83,84,136,148,151],
  "pivot": [13,25,36],
  "weighted": [148],
  "join-fanout": [44,69,71,115,140,153,173],
  "distributions": [32],
  "subtotals": [173],
  "derived": [22,150],
  "scalar": [24,70,76,79,147],
  "group-max": [40,79,167,175,177],
  "exists": [29,44,70,81,138,141,152,153,157,165,172],
  "membership": [49,70,81,153],
  "division": [147],
  "sets": [49,77,115],
  "top-n": [7,9,24,33,38,40,68,141,171,175],
  "window-basics": [150,168,175],
  "first-latest": [36,39,42,79,137,139,141,149,163,167],
  "lag": [37,42,59,60,63,89,94,143,155,158,162],
  "frames": [31,107,154,163,100],
  "running-total": [31,163],
  "moving-average": [154],
  "value-functions": [39,167],
  "window-share": [39,168],
  "quantiles": [169],
  "frequencies": [148,45],
  "cte": [20,34,37,38,66,68,76,143,152],
  "streaks": [54,155],
  "sessions": [59,63,162],
  "fill": [149],
  "interval-islands": [90],
  "recursive": [95],
  "rewrites": [76,153],
  "plans": [115,157,164],
  "partitions": [164],
  "keyset": [157],
  "join-plans": [115,173],
  "cohorts": [58,60,82,94,107,124,151],
  "lateral": [58,149,177],
  "growth": [60,89],
  "active": [49,94,170],
  "cohort-age": [49,94,98],
  "retention": [42,49,92,94,98,151],
  "funnel": [29,92,151,152],
  "business-metrics": [71,83,84,92,124,138,148,151,161],
  "attribution": [92,161],
  "experiments": [161],
  "allocation": [171],
  "quality": [8,44,63,106,115,146,149,166],
  "change-detection": [115,158,159],
  "incremental": [157,159,166],
  "late-data": [115,166],
  "cdc": [158,159],
  "scd": [124,156,159],
  "json-fields": [172],
  "json": [172]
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
