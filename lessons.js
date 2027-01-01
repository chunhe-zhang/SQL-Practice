import { practiceFor } from './practice-topics.js?v=1';

const table = (title, columns, rows) => ({ title, columns: columns.split('|'), rows });
const input = (title, columns, rows) => ({ ...table(title, columns, rows), source: true });
const recap = (title, columns, rows) => ({ ...table(title, columns, rows), recap: true });
const sql = query => ({ sql: query.trim() });
const example = (title, question, ...blocks) => ({ title, question, blocks });
const guide = (cue, steps, mistake) => ({ cue, steps, mistake });
const lesson = (id, title, learn, summary, guide, concepts, ...examples) => ({
  id, title, learn, practice: practiceFor(id), summary, guide, concepts, examples,
  track: guide ? 'patterns' : 'knowledge'
});
const chapter = (id, title, summary, parts) => ({ id, title, summary, parts });

// Reuse the per-user query so the detail and totals stay in sync.
// The original detail template is also the key for existing saved edits.
const funnelSteps = `WITH first_view AS (
    SELECT user_id, MIN(event_at) AS viewed_at
    FROM events
    WHERE kind = 'view'
    GROUP BY user_id
), carts AS (
    SELECT v.user_id, v.viewed_at, MIN(e.event_at) AS cart_at
    FROM first_view v
    LEFT JOIN events e
      ON e.user_id = v.user_id AND e.kind = 'cart'
     AND e.event_at > v.viewed_at
     AND e.event_at < v.viewed_at + INTERVAL '1 hour'
    GROUP BY v.user_id, v.viewed_at
)`;
const funnelPayments = `SELECT c.user_id, c.viewed_at, c.cart_at, MIN(e.event_at) AS paid_at
FROM carts c
LEFT JOIN events e
  ON e.user_id = c.user_id AND e.kind = 'purchase'
 AND e.event_at > c.cart_at
 AND e.event_at < c.viewed_at + INTERVAL '1 hour'
GROUP BY c.user_id, c.viewed_at, c.cart_at`;
const funnelDetail = `${funnelSteps}
${funnelPayments}
ORDER BY c.user_id;`;
const funnelCounts = `${funnelSteps},
paid AS (
${funnelPayments.split('\n').map(line => '    ' + line).join('\n')}
)

SELECT
    COUNT(viewed_at) AS viewed_users,
    COUNT(cart_at)   AS cart_users,
    COUNT(paid_at)   AS paid_users
FROM paid;`;

export const chapters = [
  chapter("fundamentals", "SQL Foundations", "Filter and sort rows, handle missing values and work with text and dates.", [
    lesson("select", "Top Rows with LIMIT", [1001,1002],
      "Use SELECT and WHERE to filter rows, then ORDER BY and LIMIT to choose the first few.",
      null,
      [
        "A SELECT query reads a source, filters rows and chooses output columns. An expression is a column, value or calculation. The names below stand for your own columns and tables.",
        table("Anatomy of a query", "Clause|What it does", [
          ["SELECT expression AS output_name","Return an expression. AS gives the result a temporary name called an alias."],
          ["FROM table_name","Choose the input table."],
          ["WHERE condition","Keep rows that satisfy the condition."],
          ["ORDER BY sort_key ASC","Sort from low to high. DESC reverses the order."],
          ["LIMIT row_count","Return at most this many rows after sorting."]
        ]),
        "Write the clauses in the order shown. SELECT * returns all columns. WHERE uses input names. ORDER BY can use an alias. Add a unique last sort key to settle ties before LIMIT.",
        "Use single quotes around text values. Numbers can be written directly. A final semicolon ends the statement."
      ],
      example("Choose two tickets", "Show the two highest priorities on team 8. Return the smaller ticket ID first when priorities tie.",
        table("tickets", "ticket_id|team_id|priority", [
          [13,8,5],
          [12,9,9],
          [14,8,4],
          [10,8,5]
        ]),
        sql(`SELECT ticket_id AS id, priority
FROM tickets
WHERE team_id = 8
ORDER BY priority DESC, id ASC
LIMIT 2;`),
        table("After filtering and sorting", "id|priority|position", [
          [10,5,1],
          [13,5,2],
          [14,4,3]
        ]),
        table("After LIMIT", "id|priority", [
          [10,5],
          [13,5]
        ]),
        "Ticket 12 has the highest priority overall. Its team is 9, so it never enters the sort.",
        recap("How to read this query", "Step|Clause|Effect", [
          [1,"FROM tickets","Start with every ticket."],
          [2,"WHERE team_id = 8","Keep rows for team 8."],
          [3,"SELECT ticket_id AS id, priority","Choose two columns and rename the first."],
          [4,"ORDER BY priority DESC, id ASC","DESC puts the largest priority first. ASC is the default. Break ties by smaller ID."],
          [5,"LIMIT 2","Return at most two rows. Without a sort, any two matches could appear."]
        ])
      )
    ),
    lesson("distinct", "DISTINCT Rows", [1005],
      "Predict which duplicates disappear when you choose different columns.",
      null,
      [
        "DISTINCT removes duplicate output rows. It compares all selected columns together.",
        table("What counts as a duplicate?", "Expression|Meaning", [
          ["SELECT first_col, second_col","Keep repeated pairs."],
          ["SELECT DISTINCT first_col","Keep each value of the first column once."],
          ["SELECT DISTINCT first_col, second_col","Keep each pair once. A difference in either column keeps both rows."]
        ]),
        "A column left out of SELECT cannot break a tie. DISTINCT alone never chooses which other values to keep."
      ],
      example("One row per customer and store", "List each customer and store combination once.",
        table("purchases", "id|customer|store|amount", [
          [101,"Maya","East",60],
          [102,"Maya","East",40],
          [103,"Maya","West",60]
        ]),
        sql(`SELECT DISTINCT customer, store
FROM purchases
ORDER BY customer, store;`),
        table("Selected columns before DISTINCT", "customer|store", [
          ["Maya","East"],
          ["Maya","East"],
          ["Maya","West"]
        ]),
        table("Result", "customer|store", [
          ["Maya","East"],
          ["Maya","West"]
        ]),
        "The East purchases project to the same pair. Neither amount survives because the query never selects amount.",
        recap("Change only the selected columns", "SQL expression|Rows|Why?", [
          ["SELECT DISTINCT customer",1,"All three rows have the same customer."],
          ["SELECT DISTINCT customer, store",2,"The first two purchases share a store."],
          ["SELECT DISTINCT customer, amount",2,"The first and third share an amount."]
        ])
      )
    ),
    lesson("predicates", "WHERE Conditions", [1003],
      "Combine AND, OR and NOT with IN and BETWEEN without changing which rows qualify.",
      null,
      [
        "A condition tests a row. Here x and y are values, low and high are bounds, and A, B and C are conditions.",
        table("Building a condition", "Expression|Meaning", [
          ["x = y","Test for equality. Use <> for inequality."],
          ["x < y","Test for a smaller value. <= also allows equality."],
          ["x > y","Test for a larger value. >= also allows equality."],
          ["x BETWEEN low AND high","Include both bounds. Equivalent to x >= low AND x <= high."],
          ["x IN (first_value, second_value)","Test whether x equals any listed value."],
          ["NOT A","Reverse true and false."],
          ["A AND B","Require both conditions to be true."],
          ["A OR B","Require at least one condition to be true."]
        ]),
        "NOT binds before AND, then OR. Use parentheses to make alternatives explicit.",
        table("Why parentheses matter", "A|B|C|A OR (B AND C)|(A OR B) AND C", [
          [true,false,false,true,false],
          [false,true,true,true,true]
        ])
      ],
      example("Filtering with AND, OR, and BETWEEN", "Keep open or queued tickets in teams 2 through 4, inclusive.",
        table("queue", "id|team|state", [
          [1,1,"open"],
          [2,2,"open"],
          [3,4,"queued"],
          [4,3,"closed"]
        ]),
        sql(`SELECT id FROM queue
WHERE (state = 'open' OR state = 'queued')
  AND team BETWEEN 2 AND 4
ORDER BY id;`),
        table("Evaluate each condition before WHERE", "id|open OR queued|team BETWEEN 2 AND 4|Both true?", [
          [1,true,false,false],
          [2,true,true,true],
          [3,true,true,true],
          [4,false,true,false]
        ]),
        table("Result", "id", [
          [2],
          [3]
        ]),
        "AND binds more tightly than OR. Without parentheses, open ticket 1 bypasses the team filter. The grouped condition can also be written as state IN ('open', 'queued')."
      )
    ),
    lesson("nulls", "NULL Comparisons", [4,1004,135],
      "Test missing values with IS NULL and compare nullable fields with IS DISTINCT FROM.",
      null,
      [
        "NULL marks a missing or unknown value. An ordinary comparison involving NULL returns UNKNOWN, even when both sides are NULL. Here x and y stand for values being compared.",
        table("Testing for missing values", "Expression|Meaning", [
          ["x IS NULL","True only when x is missing."],
          ["x IS NOT NULL","True only when x is known."],
          ["x IS DISTINCT FROM y","True when the values differ or exactly one is NULL."],
          ["x IS NOT DISTINCT FROM y","True for equal known values or two NULLs."],
          ["WHERE condition","Keep only TRUE. Both FALSE and UNKNOWN drop out."]
        ]),
        table("Ordinary comparisons", "x|x = 0|x <> 0|x IS NULL|x IS NOT NULL", [
          [0,true,false,false,true],
          [5,false,true,false,true],
          [null,"unknown","unknown",true,false]
        ]),
        "If a condition p is UNKNOWN, negating it still gives UNKNOWN. A known FALSE can settle AND, and a known TRUE can settle OR.",
        table("A missing comparison combined with a known condition", "p|NOT p|p AND FALSE|p OR TRUE|p AND TRUE|p OR FALSE", [
          ["Unknown","Unknown","False","True","Unknown","Unknown"]
        ]),
        table("Comparing for changes", "old|new|IS DISTINCT FROM|IS NOT DISTINCT FROM", [
          [5,5,false,true],
          [5,0,true,false],
          [null,5,true,false],
          [null,null,false,true]
        ]),
        "DISTINCT treats NULLs in the same position as matching when checking for duplicates.",
        "ORDER BY x NULLS LAST places missing values after known values. NULLS FIRST places them before known values."
      ],
      example("Find unassigned tickets", "Return tickets without an owner.",
        table("tickets", "id|owner", [
          [1,"Kim"],
          [2,null],
          [3,"Rae"]
        ]),
        sql(`SELECT id FROM tickets
WHERE owner IS NULL
ORDER BY id;`),
        table("Evaluate the filter", "id|owner IS NULL", [
          [1,false],
          [2,true],
          [3,false]
        ]),
        table("Result", "id", [
          [2]
        ]),
        "owner = NULL would evaluate to UNKNOWN on all three rows."
      ),
      example("Which discounts differ from zero?", "Compare ordinary inequality with a rule that also includes missing discounts.",
        table("offers", "id|discount", [
          [1,10],
          [2,0],
          [3,null]
        ]),
        sql(`SELECT id, discount, discount = 0 AS zero,
       NOT (discount = 0) AS nonzero,
       discount IS DISTINCT FROM 0 AS different
FROM offers ORDER BY id;`),
        table("Compare each discount with zero", "id|discount = 0|NOT (discount = 0)", [
          [1,"TRUE","FALSE"],
          [2,"FALSE","TRUE"],
          [3,"UNKNOWN","UNKNOWN"]
        ]),
        table("Result", "id|discount|zero|nonzero|different", [
          [1,10,false,true,true],
          [2,0,true,false,false],
          [3,null,null,null,true]
        ]),
        "WHERE discount <> 0 keeps only row 1. Row 3 might have a zero discount, so the comparison cannot establish a match. WHERE discount IS DISTINCT FROM 0 keeps rows 1 and 3."
      )
    ),
    lesson("case", "CASE Expressions", [1006],
      "Use CASE to assign a label based on the first matching condition.",
      null,
      [
        "CASE returns one value per row. It tests branches in order and stops at the first true condition.",
        table("Two ways to write CASE", "Expression|Meaning", [
          ["CASE WHEN condition THEN result ELSE fallback END","Test a condition. Repeat WHEN and THEN for additional tests."],
          ["CASE value WHEN match_value THEN result ELSE fallback END","Compare one value with each candidate using equality."],
          ["ELSE fallback","Use this result if no branch matches. Omit ELSE to return NULL in that case."]
        ]),
        "Put more specific conditions first when tests overlap. To detect a missing value, use WHEN value IS NULL in the first form."
      ],
      example("Label test results", "Keep one label per score.",
        table("tests", "id|score", [
          [1,95],
          [2,75],
          [3,42],
          [4,null]
        ]),
        sql(`SELECT id,
       CASE WHEN score IS NULL THEN 'missing'
            WHEN score >= 90 THEN 'high'
            WHEN score >= 60 THEN 'pass'
            ELSE 'retry' END AS result
FROM tests ORDER BY id;`),
        table("Which branch wins?", "id|score IS NULL|score >= 90|score >= 60|First match", [
          [1,false,true,true,"high"],
          [2,false,false,true,"pass"],
          [3,false,false,false,"ELSE"],
          [4,true,null,null,"missing"]
        ]),
        table("Result", "id|result", [
          [1,"high"],
          [2,"pass"],
          [3,"retry"],
          [4,"missing"]
        ]),
        "The table compares all tests to show which ones overlap. CASE stops at the first true test, so 95 receives high."
      )
    ),
    lesson("arithmetic", "Numeric Calculations", [1045,19],
      "Calculate differences and ratios. Use CAST before division and ROUND at the end.",
      null,
      [
        "A function takes inputs called arguments and returns a value. In a function call, commas separate arguments. Numeric types also affect the result of arithmetic.",
        table("Division, conversion and rounding", "Expression|Meaning", [
          ["numerator / denominator","With two integers, PostgreSQL truncates the quotient toward zero."],
          ["CAST(value AS type)","Convert a value to a chosen type, such as INTEGER, NUMERIC or DATE."],
          ["CAST(numerator AS NUMERIC) / denominator","Convert before division to keep the fractional part."],
          ["ROUND(value)","Round to the nearest whole number."],
          ["ROUND(value, decimal_places)","Round a numeric value to the requested number of decimal places."],
          ["MOD(value, divisor)","Return the remainder of a division. For a positive row number, a remainder of 1 after division by 2 means odd."]
        ]),
        table("Numbers and operations", "Notation|Meaning|Example", [
          ["int or integer","Whole number","7"],
          ["numeric","Exact decimal value","7.25"],
          ["+ and -","Add or subtract","8 - 3 = 5"],
          ["* and /","Multiply or divide before addition","2 + 3 * 4 = 14"],
          ["( )","Calculate the enclosed expression first","(2 + 3) * 4 = 20"]
        ]),
        table("PostgreSQL arithmetic", "Expression|Meaning|Result", [
          ["1 / 4","Two integer inputs discard the fractional part.",0],
          ["CAST(1 AS numeric)","Change the type before dividing. The value is still one.",1],
          ["CAST(1 AS NUMERIC) / 4","Convert one operand before dividing.",0.25],
          ["ROUND(2.675, 2)","The first argument is the number. The second sets the decimal places.",2.68],
          ["ROUND(2.675)","Omit the scale to round to a whole number.",3],
          ["MOD(5, 2)","Five divided by two leaves one.",1]
        ]),
        "Casting after integer division cannot recover a lost fraction."
      ],
      example("Cost per ticket", "The number of tickets is always positive. How much did each ticket cost?",
        table("purchases", "id|cost|tickets", [
          [1,5,2],
          [2,10,3]
        ]),
        sql(`SELECT id, cost / tickets AS whole,
       ROUND(CAST(cost AS numeric) / tickets, 2) AS per_ticket
FROM purchases ORDER BY id;`),
        table("Before rounding to two decimal places", "id|Integer division|Decimal division", [
          [1,"5 / 2 = 2","5.0 / 2 = 2.5"],
          [2,"10 / 3 = 3","10.0 / 3 ≈ 3.333…"]
        ]),
        table("Result", "id|whole|per_ticket", [
          [1,2,2.5],
          [2,3,3.33]
        ])
      )
    ),
    lesson("expressions", "COALESCE vs. NULLIF", [1049,1007],
      "Choose a fallback with COALESCE and prevent division by zero with NULLIF.",
      null,
      [
        "COALESCE supplies a fallback for a missing value. NULLIF turns a particular value into NULL.",
        table("Choosing a fallback or a guard", "Expression|Meaning", [
          ["COALESCE(first_value, fallback)","Return the first non-NULL argument from left to right. More arguments are allowed. All NULLs give NULL."],
          ["NULLIF(value, unwanted_value)","Return NULL if the two arguments compare equal. Otherwise return the first argument."],
          ["CAST(numerator AS NUMERIC) / NULLIF(denominator, 0)","Preserve fractions and return NULL for a zero or missing denominator."]
        ]),
        recap("Fallbacks and missing values", "Expression|Meaning|Result", [
          ["COALESCE(NULL, 5, 9)","Return the first non-NULL argument.",5],
          ["COALESCE(0, 5)","Zero is known. Stop there.",0],
          ["COALESCE(NULL, NULL)","No known argument remains.",null],
          ["NULLIF(0, 0)","Return NULL when the two arguments are equal.",null],
          ["NULLIF(7, 0)","Otherwise return the first argument.",7],
          ["5 / NULLIF(0, 0)","The divisor becomes NULL before division.",null]
        ]),
        "A zero rate means measured zero. A missing denominator leaves the rate undefined.",
        table("Common casts", "Target|Use", [
          ["CAST(value AS INTEGER)","Read whole-number text as an integer."],
          ["CAST(value AS NUMERIC)","Keep the fractional part when dividing."]
        ])
      ],
      example("Use the first available label", "Prefer a nickname, then a legal name, then a fallback.",
        table("profiles", "id|nickname|legal_name", [
          [1,"May","Maya"],
          [2,null,"Jo"],
          [3,null,null]
        ]),
        sql(`SELECT id, COALESCE(nickname, legal_name, 'Guest') AS label
FROM profiles ORDER BY id;`),
        table("First available argument", "id|COALESCE chooses", [
          [1,"nickname"],
          [2,"legal_name"],
          [3,"'Guest'"]
        ]),
        table("Result", "id|label", [
          [1,"May"],
          [2,"Jo"],
          [3,"Guest"]
        ])
      ),
      example("Conversion rates for quiet stores", "Label missing traffic separately from a day with no visitors and keep a measured zero.",
        table("traffic", "store|sales|visits", [
          [1,1,4],
          [2,0,4],
          [3,0,0],
          [4,0,null]
        ]),
        sql(`SELECT store,
       CASE WHEN visits IS NULL THEN 'missing'
            WHEN visits = 0 THEN 'no visits'
            ELSE 'measured' END AS status,
       ROUND(CAST(sales AS NUMERIC) / NULLIF(visits, 0), 2) AS rate,
       COALESCE(visits, 0) AS display_visits
FROM traffic ORDER BY store;`),
        table("Protect the denominator before division", "store|visits IS NULL|visits = 0|NULLIF(visits, 0)", [
          [1,false,false,4],
          [2,false,false,4],
          [3,false,true,null],
          [4,true,null,null]
        ]),
        table("Result", "store|status|rate|display_visits", [
          [1,"measured",0.25,4],
          [2,"measured",0,4],
          [3,"no visits",null,0],
          [4,"missing",null,0]
        ]),
        "For store 1 the denominator stays 4. For store 3 it becomes NULL. The display column hides the difference between stores 3 and 4, so calculate the rate from the original visits."
      )
    ),
    lesson("cleanup", "Text Cleanup", [1046,1008],
      "Clean labels, match email domains with LIKE and split an address at @.",
      null,
      [
        "Clean the text before comparing it. Use = for an exact match and LIKE when part of the text can vary.",
        table("Clean and match text", "Expression|Meaning", [
          ["TRIM(text_value)","Remove spaces from both ends. Keep internal spaces."],
          ["LOWER(text_value)","Convert letters to lowercase."],
          ["UPPER(text_value)","Convert letters to uppercase."],
          ["LOWER(TRIM(text_value))","Trim first, then convert to lowercase."],
          ["text_value LIKE pattern","Match the whole string. % matches zero or more characters. _ matches exactly one."]
        ]),
        "TRIM leaves an empty string when the input contains only spaces. Use NULLIF(TRIM(text_value), '') to treat blank values as missing.",
        table("Where to put the wildcard", "Pattern|Meaning", [
          ["LIKE 'abc%'","Starts with abc."],
          ["LIKE '%abc'","Ends with abc."],
          ["LIKE '%abc%'","Contains abc anywhere."],
          ["LIKE 'abc_'","Starts with abc and has exactly one more character."]
        ]),
        table("Read part of a string", "Expression|Meaning", [
          ["POSITION(delimiter IN text_value)","Find the first occurrence of the delimiter. The first character is at position 1. A missing delimiter gives 0."],
          ["LEFT(text_value, n)","Take the first n characters."],
          ["SUBSTRING(text_value, start_pos)","Read from start_pos to the end, including the character at start_pos."]
        ])
      ],
      example("Match an exact email domain", "Keep addresses at bank.com. Ignore case and surrounding spaces. Return the full cleaned address. Each address contains one @.",
        table("contacts", "id|email", [
          [1," Mia@BANK.COM "],
          [2,"lee@bank.com.uk"],
          [3,"jo@mybank.com"],
          [4,"team@bank.com"]
        ]),
        sql(`SELECT id, LOWER(TRIM(email)) AS clean_email
FROM contacts
WHERE LOWER(TRIM(email)) LIKE '%@bank.com'
ORDER BY id;`),
        table("Check the suffix after cleaning", "id|clean_email|LIKE '%@bank.com'", [
          [1,"mia@bank.com",true],
          [2,"lee@bank.com.uk",false],
          [3,"jo@mybank.com",false],
          [4,"team@bank.com",true]
        ]),
        table("Result", "id|clean_email", [
          [1,"mia@bank.com"],
          [4,"team@bank.com"]
        ]),
        "The @ rules out mybank.com. With no % after .com, the address must end there, so bank.com.uk is excluded too."
      ),
      example("Split an email at @", "Each address is already clean and contains exactly one @. Return the username and domain in separate columns.",
        table("users", "id|email", [
          [1,"mia@bank.com"],
          [2,"alex.lee@fund.org"]
        ]),
        sql(`SELECT id,
       LEFT(email, POSITION('@' IN email) - 1) AS username,
       SUBSTRING(email, POSITION('@' IN email) + 1) AS domain
FROM users
ORDER BY id;`),
        table("Locate @ and skip it", "id|@ position|characters before @|domain starts at", [
          [1,4,3,5],
          [2,9,8,10]
        ]),
        table("Result", "id|username|domain", [
          [1,"mia","bank.com"],
          [2,"alex.lee","fund.org"]
        ]),
        "In mia@bank.com, @ is character 4. LEFT takes the first 3 characters. SUBSTRING starts at character 5. Both skip the @."
      )
    ),
    lesson("dates", "Date Arithmetic", [1047],
      "Add an interval to a timestamp or count days between dates.",
      null,
      [
        "Choose a time type according to what you need to record. Two locations can show different clock readings for the same instant.",
        table("Choose a type", "Data type|Meaning", [
          ["DATE","A calendar day with no time of day."],
          ["TIMESTAMP","A clock reading on a date, without a time zone."],
          ["INTERVAL","A span measured in units such as months, days or hours."]
        ]),
        "These examples run in PostgreSQL. Here d is a DATE and t is a TIMESTAMP. Subtracting two dates gives days. Subtracting two timestamps gives an interval. Date arithmetic syntax varies by database.",
        table("Typed values and boundaries", "Expression|How to read it", [
          ["DATE '2025-04-01'","One date. Add an integer to move by days."],
          ["TIMESTAMP '2025-04-01'","Midnight at the start of that date."],
          ["CAST(t AS DATE)","Keep the date and drop the clock time."],
          ["t - INTERVAL '1 month'","Move back one calendar month."],
          ["later_timestamp - earlier_timestamp","Elapsed interval between timestamps."]
        ]),
        input("Input values", "d|t", [
          ["2025-03-31","2025-03-31 15:00"]
        ]),
        table("Date and timestamp arithmetic", "Expression|Meaning|Result", [
          ["d + 1","Shift a date by one day","2025-04-01"],
          ["d - DATE '2025-03-01'","Elapsed days",30],
          ["t + INTERVAL '1 hour'","Shift a timestamp","2025-03-31 16:00"]
        ]),
        "Use an inclusive start and exclusive end for timestamps. A last-day midnight upper bound would miss most of that day."
      ],
      example("April processing time", "Keep jobs opened in April. How many calendar dates separate opening from completion?",
        table("jobs", "id|opened|finished", [
          [1,"2025-04-30 23:55","2025-05-01 00:05"],
          [2,"2025-04-02 08:00","2025-04-02 15:00"],
          [3,"2025-05-01 00:00","2025-05-01 09:00"]
        ]),
        sql(`SELECT id, CAST(finished AS DATE) - CAST(opened AS DATE) AS days
FROM jobs
WHERE opened >= TIMESTAMP '2025-04-01'
  AND opened < TIMESTAMP '2025-05-01'
ORDER BY id;`),
        table("Check the April boundary and compare calendar dates", "id|CAST(opened AS DATE)|CAST(finished AS DATE)|Opened in April?", [
          [1,"2025-04-30","2025-05-01",true],
          [2,"2025-04-02","2025-04-02",true],
          [3,"2025-05-01","2025-05-01",false]
        ]),
        table("Result", "id|days", [
          [1,1],
          [2,0]
        ]),
        "Job 1 took ten minutes but crossed midnight. Job 3 starts exactly at the excluded boundary."
      )
    ),
    lesson("periods", "Date Parts", [1009,1029],
      "Use DATE_TRUNC for a period boundary and EXTRACT for a numeric field.",
      null,
      [
        "DATE_TRUNC returns the start of a period. EXTRACT returns one numeric field. Here t represents a timestamp.",
        table("Period boundaries and fields", "Expression|Meaning", [
          ["DATE_TRUNC('month', t)","Return the first day of the same month and year at midnight."],
          ["CAST(DATE_TRUNC('week', t) AS DATE)","Return the Monday of that week as a date."],
          ["EXTRACT(MONTH FROM t)","Return the month number, from 1 to 12."],
          ["EXTRACT(YEAR FROM t)","Return the year number."]
        ]),
        "Use a period start to group by month across years. Grouping by month number alone combines the same month in every year.",
        input("Input timestamp", "t", [
          ["2025-03-31 15:00"]
        ]),
        table("Truncating and extracting", "Expression|Meaning|Result", [
          ["DATE_TRUNC('month', t)","Reset smaller fields to the start of the month.","2025-03-01 00:00"],
          ["CAST(DATE_TRUNC('week', t) AS DATE)","Return Monday as a date.","2025-03-31"],
          ["EXTRACT(MONTH FROM t)","Return the month number.",3],
          ["EXTRACT(YEAR FROM t)","Return the year number.",2025]
        ]),
        table("Which expression keeps the year?", "t|EXTRACT(MONTH FROM t)|CAST(DATE_TRUNC('month', t) AS DATE)", [
          ["2024-03-31 15:00",3,"2024-03-01"],
          ["2025-03-31 15:00",3,"2025-03-01"]
        ])
      ],
      example("Assign March events to their reporting month", "For timestamp values stored in local business time, select March 2025 events and label them with the month start.",
        table("events", "event_at", [
          ["2025-02-28 23:59:59.999"],
          ["2025-03-01 00:00:00"],
          ["2025-03-31 23:59:59.999"],
          ["2025-04-01 00:00:00"]
        ]),
        sql(`SELECT event_at, CAST(DATE_TRUNC('month', event_at) AS DATE) AS month_start
FROM events
WHERE event_at >= TIMESTAMP '2025-03-01'
  AND event_at <  TIMESTAMP '2025-04-01'
ORDER BY event_at;`),
        table("March predicate evaluated at the boundaries", "event_at|included|month_start", [
          ["2025-02-28 23:59:59.999","no","—"],
          ["2025-03-01 00:00:00","yes","2025-03-01"],
          ["2025-03-31 23:59:59.999","yes","2025-03-01"],
          ["2025-04-01 00:00:00","no","—"]
        ]),
        table("Result", "event_at|month_start", [
          ["2025-03-01 00:00:00","2025-03-01"],
          ["2025-03-31 23:59:59.999","2025-03-01"]
        ]),
        "The interval ends exactly at April 1 midnight. The last fraction of a second in March still qualifies."
      ),
      example("Follow-up dates", "Show a date seven days after signup and its year.",
        table("members", "id|joined", [
          [1,"2025-12-29"],
          [2,"2026-01-01"]
        ]),
        sql(`SELECT id, joined + 7 AS due,
       EXTRACT(YEAR FROM joined + 7) AS due_year
FROM members ORDER BY id;`),
        table("Add seven days before extracting the year", "id|joined|joined + 7", [
          [1,"2025-12-29","2026-01-05"],
          [2,"2026-01-01","2026-01-08"]
        ]),
        table("Result", "id|due|due_year", [
          [1,"2026-01-05",2026],
          [2,"2026-01-08",2026]
        ])
      )
    )
  ]),
  chapter("joins", "Joins", "Match rows, find missing combinations and reconcile snapshots.", [
    lesson("join-types", "Join Types", [67,1031],
      "Choose which unmatched rows to keep with INNER, LEFT and RIGHT JOIN.",
      null,
      [
        "A join pairs rows from two inputs. The table before JOIN is the left input. ON states when a pair matches.",
        table("Which rows survive?", "Join|What it does", [
          ["INNER JOIN","Return every matching pair. JOIN alone means INNER JOIN."],
          ["LEFT JOIN","Keep every matching pair and one row for each unmatched left row."],
          ["RIGHT JOIN","Keep every matching pair and one row for each unmatched right row."]
        ]),
        "An outer join fills the missing side with NULLs. If one row matches several others, it appears in several pairs.",
        "An alias is a short table name. FROM customers AS c JOIN orders AS o names the two inputs c and o. A dot identifies the source of a column. A key is a column or set of columns that identifies a row.",
        table("Read the matching condition", "Syntax|What is matched", [
          ["ON c.id = o.customer_id","Column names may differ. NULL = NULL is unknown, so it produces no match."],
          ["USING (customer_id)","Compare the two customer_id columns for equality. Return one shared key column."],
          ["USING (shop, day)","Compare both same-named columns for equality. Both comparisons must be true."],
          ["LEFT OUTER JOIN","OUTER is optional. The left input is preserved."],
          ["No matching row","An outer join fills the absent side with NULLs. A matched row can still have missing attributes."]
        ]),
        "When one table has an alias c, c.* selects all columns from that table."
      ],
      example("Keep only matches", "Which orders have a customer in the directory?",
        table("customers", "customer_id", [
          [1],
          [2]
        ]),
        table("orders", "order_id|customer_id", [
          [11,1],
          [12,1],
          [14,3]
        ]),
        sql(`SELECT c.customer_id, o.order_id
FROM customers c
JOIN orders o ON c.customer_id = o.customer_id
ORDER BY c.customer_id, o.order_id;`),
        table("Which rows survive this join?", "c.customer_id|o.customer_id|o.order_id|Keep?", [
          [1,1,11,true],
          [1,1,12,true],
          [2,null,null,false],
          [null,3,14,false]
        ]),
        table("Result", "customer_id|order_id", [
          [1,11],
          [1,12]
        ])
      ),
      example("Show orders alongside the customer directory", "Keep every customer, including those without orders.",
        table("customers", "customer_id", [
          [1],
          [2]
        ]),
        table("orders", "order_id|customer_id", [
          [11,1],
          [12,1],
          [14,3]
        ]),
        sql(`SELECT c.customer_id, o.order_id
FROM customers c
LEFT JOIN orders o USING (customer_id)
ORDER BY c.customer_id, o.order_id;`),
        table("Which rows survive this join?", "c.customer_id|o.customer_id|o.order_id|Keep?", [
          [1,1,11,true],
          [1,1,12,true],
          [2,null,null,true],
          [null,3,14,false]
        ]),
        table("LEFT JOIN output", "customer_id|order_id", [
          [1,11],
          [1,12],
          [2,null]
        ]),
        "Customer 1 appears twice. Customer 2 appears with NULL because the left table is preserved. Order 14 has no matching left row.",
        recap("Which rows does each join keep?", "Join|Matching pairs|Unmatched customers|Unmatched orders|Rows", [
          ["INNER JOIN",2,0,0,2],
          ["LEFT JOIN",2,1,0,3],
          ["RIGHT JOIN",2,0,1,3]
        ])
      )
    ),
    lesson("join-filter", "ON vs. WHERE", [1015],
      "Decide whether a condition limits matches or removes rows after an outer join.",
      null,
      [
        "A LEFT JOIN first looks for matching pairs. If a left row has no match, SQL supplies a row with NULLs on the right. WHERE then tests the result. Here key_match links the two inputs and condition is an additional test.",
        table("Where to place a condition", "Expression|Meaning", [
          ["LEFT JOIN right_table ON key_match AND condition","Limit eligible matches. Keep a left row even if none qualify."],
          ["WHERE condition","Filter after the join. A test on the right side can discard the NULL-filled row."],
          ["WHERE right_key IS NULL","Keep only unmatched rows if every real match has a non-NULL right key."]
        ]),
        "Use ON to restrict matches while preserving the left input. Use WHERE to decide which joined rows to return."
      ],
      example("Keep unpaid customers visible", "Show paid order IDs beside every customer. Include customers without paid orders.",
        table("customers", "id", [
          [1],
          [2],
          [3]
        ]),
        table("orders", "id|customer_id|status", [
          [11,1,"paid"],
          [12,2,"pending"]
        ]),
        sql(`SELECT c.id, o.id AS paid_order
FROM customers c LEFT JOIN orders o
  ON o.customer_id = c.id AND o.status = 'paid'
ORDER BY c.id, o.id;`),
        table("Check each customer before adding NULL placeholders", "c.id|Order with matching ID|Order status|Matches both ON tests?", [
          [1,11,"paid",true],
          [2,12,"pending",false],
          [3,null,null,false]
        ]),
        table("Result", "id|paid_order", [
          [1,11],
          [2,null],
          [3,null]
        ]),
        "Customer 2 has only a pending order. Customer 3 has none. Both survive. Adding WHERE o.id IS NULL would keep just these two customers.",
        "Move the status condition from ON to WHERE, keeping the customer ID match in ON.",
        recap("Which customers survive?", "c.id|Original match|AND o.status = 'paid' in ON|WHERE o.status = 'paid'", [
          [1,"paid","Order 11","Order 11"],
          [2,"pending","NULL order fields","Removed (false)"],
          [3,null,"NULL order fields","Removed (unknown)"]
        ])
      )
    ),
    lesson("self-join", "Self Join", [11],
      "Read one table in two roles, such as employee and manager.",
      null,
      [
        "A self join reads the same table twice. Give each copy a different alias so every column reference identifies its role.",
        table("Two roles for one table", "Expression|Meaning", [
          ["FROM records AS child","Start with one row whose parent you want to find."],
          ["LEFT JOIN records AS parent","Use a second copy to look up the parent. Keep every child, even without a match."],
          ["ON child.parent_id = parent.id","Match the child’s reference to the parent’s unique key."]
        ]),
        "Use INNER JOIN if both roles must exist. The two aliases can refer to the same physical row unless a condition excludes it."
      ],
      example("Who reports to whom?", "List every employee and their direct manager. Keep the head of the team.",
        table("staff", "id|name|manager_id|salary", [
          [1,"Jo",null,90],
          [2,"Kim",1,95],
          [3,"Pat",1,85],
          [4,"Sam",2,95]
        ]),
        sql(`SELECT e.name AS employee, m.name AS manager
FROM staff AS e
LEFT JOIN staff AS m ON e.manager_id = m.id
ORDER BY e.id;`),
        table("After the join", "e.id|e.manager_id|m.id|m.name", [
          [1,null,null,null],
          [2,1,1,"Jo"],
          [3,1,1,"Jo"],
          [4,2,2,"Kim"]
        ]),
        table("Result", "employee|manager", [
          ["Jo",null],
          ["Kim","Jo"],
          ["Pat","Jo"],
          ["Sam","Kim"]
        ]),
        "Kim appears as an employee under Jo and as Sam’s manager. An INNER JOIN would drop Jo’s employee row."
      ),
      example("Compare salaries", "Using the same staff table, find employees who earn more than their direct manager.",
        table("staff", "id|name|manager_id|salary", [
          [1,"Jo",null,90],
          [2,"Kim",1,95],
          [3,"Pat",1,85],
          [4,"Sam",2,95]
        ]),
        sql(`SELECT e.name AS employee, e.salary, m.salary AS manager_salary
FROM staff AS e
JOIN staff AS m ON e.manager_id = m.id
WHERE e.salary > m.salary
ORDER BY e.id;`),
        table("Before the salary filter", "employee|salary|manager_salary|keep", [
          ["Kim",95,90,"Yes"],
          ["Pat",85,90,"No"],
          ["Sam",95,95,"No"]
        ]),
        table("Result", "employee|salary|manager_salary", [
          ["Kim",95,90]
        ]),
        "The join identifies the correct manager before the comparison. Sam earns exactly as much as Kim, so the strict comparison excludes Sam."
      )
    ),
    lesson("cartesian", "CROSS JOIN", [1101],
      "Generate every combination of two inputs.",
      null,
      [
        "CROSS JOIN pairs every row of the left input with every row of the right input. With m and n rows, the result has m × n rows, including any repeated pairs.",
        table("All pairs", "Expression|Meaning", [
          ["FROM a CROSS JOIN b","Pair each row in a with every row in b. No ON condition is needed."],
          ["m × n","Multiply input row counts. If either input is empty, there are no pairs."]
        ])
      ],
      example("All desk shifts", "List each desk with each shift.",
        table("desks", "desk", [
          [1],
          [2]
        ]),
        table("shifts", "shift", [
          ["AM"],
          ["PM"]
        ]),
        sql(`SELECT d.desk, s.shift
FROM desks d CROSS JOIN shifts s
ORDER BY d.desk, s.shift;`),
        table("Pairs per desk", "desk|Shifts|Rows", [
          [1,"AM, PM",2],
          [2,"AM, PM",2]
        ]),
        table("Result", "desk|shift", [
          [1,"AM"],
          [1,"PM"],
          [2,"AM"],
          [2,"PM"]
        ])
      )
    ),
    lesson("outer-join", "FULL OUTER JOIN", [1035],
      "Keep matching rows and unmatched keys from either table.",
      null,
      [
        "FULL OUTER JOIN keeps every matching pair and unmatched rows from both inputs. FULL JOIN is the same operation. Missing sides are filled with NULLs.",
        table("Keep both sides", "Expression|Meaning", [
          ["a FULL JOIN b ON a.id = b.id","Return matched pairs and fill the missing side of unmatched rows with NULL."],
          ["COALESCE(a.id, b.id)","Pick the available key for display or sorting."]
        ])
      ],
      example("Read both sides", "Show both original keys even when one side is missing.",
        table("old_ids", "id", [
          [1],
          [2]
        ]),
        table("new_ids", "id", [
          [2],
          [3]
        ]),
        sql(`SELECT a.id AS old_id, b.id AS new_id
FROM old_ids a FULL JOIN new_ids b ON a.id = b.id
ORDER BY COALESCE(a.id, b.id);`),
        table("Key membership", "id|In old?|In new?", [
          [1,true,false],
          [2,true,true],
          [3,false,true]
        ]),
        table("Result", "old_id|new_id", [
          [1,null],
          [2,2],
          [null,3]
        ])
      )
    ),
    lesson("range-join", "Non-Equi Joins", [1102],
      "Match a value to a band using inequalities in ON.",
      null,
      [
        "A non-equi join uses a comparison such as < or >= in its matching rule. A half-open interval includes its start and excludes its end.",
        table("Read the bounds", "Expression|Meaning", [
          ["x >= low","Include the lower bound."],
          ["x < high","Exclude the upper bound."],
          ["x >= low AND x < high","An exact boundary belongs only to the next adjacent band."]
        ])
      ],
      example("Assign a risk band", "Which band contains each score?",
        table("scores", "id|points", [
          [1,49],
          [2,50],
          [3,85]
        ]),
        table("bands", "label|lo|hi", [
          ["Low",0,50],
          ["High",50,101]
        ]),
        sql(`SELECT s.id, b.label
FROM scores s JOIN bands b
  ON s.points >= b.lo AND s.points < b.hi
ORDER BY s.id;`),
        table("Evaluate each band", "id|0 ≤ points < 50|50 ≤ points < 101", [
          [1,true,false],
          [2,false,true],
          [3,false,true]
        ]),
        table("Result", "id|label", [
          [1,"Low"],
          [2,"High"],
          [3,"High"]
        ])
      )
    ),
    lesson("missing-matches", "Find Missing Matches", [3],
      "Keep left rows that have no match on the right.",
      guide("Which records have no qualifying partner?",
        ["Start with all left keys.","LEFT JOIN eligible rows on the key.","Keep rows where the right key IS NULL."],
        "Testing a nullable attribute can hide a real match."),
      [
        table("Test the right key", "Expression|Meaning", [
          ["LEFT JOIN ... ON ...","Keep all left rows. Put right-side eligibility tests in ON."],
          ["WHERE right_table.id IS NULL","A missing non-nullable right key identifies a row with no match."]
        ])
      ],
      example("Customers without a paid invoice", "Which customers have no paid invoice, including customers with no invoices?",
        table("customers", "id", [
          [1],
          [2],
          [3]
        ]),
        table("invoices", "id|customer_id|status", [
          [4,1,"paid"],
          [5,2,"open"]
        ]),
        sql(`SELECT c.id
FROM customers c
LEFT JOIN invoices i
  ON i.customer_id = c.id AND i.status = 'paid'
WHERE i.id IS NULL
ORDER BY c.id;`),
        table("After LEFT JOIN", "c.id|i.id|No paid invoice?", [
          [1,4,false],
          [2,null,true],
          [3,null,true]
        ]),
        table("Result", "id", [
          [2],
          [3]
        ])
      )
    ),
    lesson("unique-pairs", "Unique Pairs", [1016],
      "Return each pair once, excluding self-matches and mirror images.",
      guide("Does A with B mean the same thing as B with A?",
        ["Join two copies on their shared attributes.","Keep only a.id < b.id."],
        "Using <> produces both directions."),
      [
        "Give the two copies of a table the aliases a and b. Each row has a unique, non-NULL id. An unordered pair has the same meaning in either direction.",
        table("Choosing which pairs to keep", "Expression|Meaning", [
          ["a.group_id = b.group_id","Match rows within the same group. A row can match itself."],
          ["a.id <> b.id","Exclude self-pairs. Both directions remain."],
          ["a.id < b.id","Exclude self-pairs and keep only the direction with the smaller ID first."]
        ]),
        "Combine the group test with one ID test using AND. Use <> when the direction matters and < when each pair should appear once."
      ],
      example("Pair teammates once", "List pairs from the same team, smaller ID first. Players may share a name.",
        table("players", "id|name|team", [
          [1,"Kai","A"],
          [2,"Lee","A"],
          [3,"Kai","A"],
          [4,"Jo","B"]
        ]),
        sql(`SELECT a.id AS first_id, b.id AS second_id
FROM players AS a
JOIN players AS b ON a.team = b.team AND a.id < b.id
ORDER BY a.id, b.id;`),
        table("Test each same-team pair", "a.id|b.id|a.id <> b.id|a.id < b.id", [
          [1,1,false,false],
          [1,2,true,true],
          [1,3,true,true],
          [2,1,true,false],
          [2,2,false,false],
          [2,3,true,true],
          [3,1,true,false],
          [3,2,true,false],
          [3,3,false,false],
          [4,4,false,false]
        ]),
        table("Result", "first_id|second_id", [
          [1,2],
          [1,3],
          [2,3]
        ]),
        "Players 1 and 3 have the same name. Comparing names would lose that pair. The ID comparison keeps it."
      )
    ),
    lesson("cross-join", "Missing Combinations", [1017],
      "Generate all expected pairs with CROSS JOIN, then find the missing ones.",
      guide("Which expected combinations never appeared?",
        ["Build the full grid with CROSS JOIN.","LEFT JOIN the facts on every grid key.","Keep only unmatched rows."],
        "Joining on just one key can hide an entire gap."),
      [
        table("Finding missing combinations", "Expression|Meaning", [
          ["CROSS JOIN","Generate all possible pairs."],
          ["LEFT JOIN records ON pair_match","Match recorded pairs on both keys while preserving every generated pair."],
          ["WHERE matched_id IS NULL","Keep pairs with no record. Use an ID guaranteed to be present on every actual match."]
        ]),
        table("Predict output size before a match", "Input sizes|Rows before matching", [
          ["2 sites × 3 shifts",6],
          ["2 sites × 0 shifts",0],
          ["2 sites × 3 shifts × 7 days",42]
        ])
      ],
      example("Find a reporting gap", "Return each site and shift with no check-in.",
        table("sites", "site", [
          [1],
          [2]
        ]),
        table("shifts", "shift", [
          ["am"],
          ["pm"]
        ]),
        table("checkins", "site|shift", [
          [1,"am"],
          [1,"am"],
          [2,"pm"]
        ]),
        sql(`SELECT s.site, t.shift
FROM sites s CROSS JOIN shifts t
LEFT JOIN checkins c ON c.site = s.site AND c.shift = t.shift
WHERE c.site IS NULL
ORDER BY s.site, t.shift;`),
        table("Expected pairs and check-in status", "site|shift|has check-in", [
          [1,"am",true],
          [1,"pm",false],
          [2,"am",false],
          [2,"pm",true]
        ]),
        table("LEFT JOIN before WHERE", "s.site|t.shift|c.site|c.shift", [
          [1,"am",1,"am"],
          [1,"am",1,"am"],
          [1,"pm",null,null],
          [2,"am",null,null],
          [2,"pm",2,"pm"]
        ]),
        table("Result", "site|shift", [
          [1,"pm"],
          [2,"am"]
        ]),
        "Four expected combinations minus two distinct observed pairs leaves two gaps. Subtracting three check-in rows would give the wrong count."
      )
    ),
    lesson("full-join", "Data Reconciliation", [53,1026],
      "Compare two extracts or snapshots by key to find missing, extra and changed records.",
      guide("Which records differ between two sources or between two points in time?",
        ["Check that the key is unique and non-NULL on both sides.","Use FULL JOIN to keep every key. Classify one-sided keys first.","Compare the attributes of matched rows and omit unchanged records."],
        "Only a complete later snapshot can establish a deletion by absence. A partial feed may simply have no new event for that key."),
      [
        "The same comparison works for an expected list versus a loaded list and for an older snapshot versus a newer one. The labels depend on what each side represents.",
        table("Classify each key", "Condition|Expected vs loaded|Before vs after", [
          ["Left key is NULL","Extra","Insert"],
          ["Right key is NULL","Missing","Delete"],
          ["Both keys present, any attribute differs","Changed","Update"],
          ["Both keys present, all attributes agree","Skip","Skip"]
        ]),
        table("Compare records safely", "Expression|Meaning", [
          ["FULL JOIN","Keep all keys, filling the absent side with NULLs."],
          ["COALESCE(left_id, right_id)","Return the available key for each row."],
          ["left_value IS DISTINCT FROM right_value","Detect a difference when just one value is NULL. Two NULLs agree."]
        ]),
        "Check for missing rows using the key. A NULL in an attribute can belong to a real row. When comparing multiple attributes, join their difference tests with OR."
      ],
      example("Compare two daily extracts", "Report only missing, unexpected or changed SKUs. NULL units mean unknown.",
        table("expected", "sku|units", [
          ["A",0],
          ["B",null],
          ["C",8]
        ]),
        table("loaded", "sku|units", [
          ["B",0],
          ["C",8],
          ["D",3]
        ]),
        sql(`SELECT COALESCE(e.sku, l.sku) AS sku,
       CASE WHEN e.sku IS NULL THEN 'extra'
            WHEN l.sku IS NULL THEN 'missing'
            ELSE 'changed' END AS issue
FROM expected e FULL JOIN loaded l ON e.sku = l.sku
WHERE e.sku IS NULL OR l.sku IS NULL
   OR e.units IS DISTINCT FROM l.units
ORDER BY sku;`),
        "What if you remove WHERE? The first four columns below show the values from the FULL JOIN. The query returns only the last two columns. COALESCE picks the available SKU, and CASE assigns the issue.",
        table("Without WHERE · joined values and calculated columns", "e.sku|e.units|l.sku|l.units|sku (COALESCE)|issue (CASE)", [
          ["A",0,null,null,"A","missing"],
          ["B",null,"B",0,"B","changed"],
          ["C",8,"C",8,"C","changed"],
          [null,null,"D",3,"D","extra"]
        ]),
        "Why does C say 'changed'? CASE checks only whether a key is missing. Both keys exist for B and C, so both reach ELSE 'changed'. Only WHERE compares the units.",
        table("Output without WHERE", "sku|issue", [
          ["A","missing"],
          ["B","changed"],
          ["C","changed"],
          ["D","extra"]
        ]),
        table("Output with WHERE", "sku|issue", [
          ["A","missing"],
          ["B","changed"],
          ["D","extra"]
        ]),
        "With WHERE, C drops out because 8 equals 8. B stays because NULL IS DISTINCT FROM 0 is true. A and D stay because each is missing a key on one side."
      ),
      example("Produce a change set", "Compare two complete account snapshots. Report inserts, deletes and changes to either city or tier. Skip unchanged accounts.",
        table("before_load", "id|city|tier", [
          [1,null,1],
          [2,"NY",2],
          [3,null,1]
        ]),
        table("after_load", "id|city|tier", [
          [1,"LA",1],
          [3,null,1],
          [4,"NY",2]
        ]),
        sql(`SELECT COALESCE(a.id, b.id) AS id,
       CASE WHEN b.id IS NULL THEN 'insert'
            WHEN a.id IS NULL THEN 'delete'
            ELSE 'update' END AS action
FROM before_load b FULL JOIN after_load a ON a.id = b.id
WHERE b.id IS NULL OR a.id IS NULL
   OR a.city IS DISTINCT FROM b.city
   OR a.tier IS DISTINCT FROM b.tier
ORDER BY id;`),
        table("FULL JOIN before filtering unchanged rows", "b.id|b.city|b.tier|a.id|a.city|a.tier|Decision", [
          [1,null,1,1,"LA",1,"Update"],
          [2,"NY",2,null,null,null,"Delete"],
          [3,null,1,3,null,1,"Skip"],
          [null,null,null,4,"NY",2,"Insert"]
        ]),
        table("Result", "id|action", [
          [1,"update"],
          [2,"delete"],
          [4,"insert"]
        ]),
        "Account 1 moved from NULL to LA. Account 3 has NULL on both sides and stays out. On an incremental feed, account 2 might simply have had no new event. Require an explicit delete signal there."
      )
    )
  ]),
  chapter("aggregation", "Aggregation", "Use GROUP BY and CTEs to find duplicates, calculate rates and pair events.", [
    lesson("groups", "GROUP BY", [1036],
      "Decide what one row represents before calculating any totals.",
      null,
      [
        "Grain means what one row represents. GROUP BY puts rows with the same key values into a group. An aggregate function summarizes that group as one value.",
        table("Choosing the output grain", "Expression|Meaning", [
          ["GROUP BY group_key","Return one row per distinct key. All NULL keys form one group."],
          ["GROUP BY first_key, second_key","Return one row per distinct combination of the two keys."],
          ["GROUP BY unique_id","A unique, non-NULL ID leaves each input row in its own group."]
        ]),
        "Use grouping keys to label the output. An aggregate query without GROUP BY treats the entire input as one group.",
        "PostgreSQL accepts GROUP BY 1 for the first selected expression and allows a simple output alias as a grouping key. Explicit input expressions avoid name conflicts."
      ],
      example("List the combinations sold", "Which items were sold in each store?",
        input("purchases", "id|store|item", [
          [1,"East","Tea"],
          [2,"East","Tea"],
          [3,"East","Rice"]
        ]),
        sql(`SELECT store, item
FROM purchases
GROUP BY store, item
ORDER BY store, item;`),
        table("Collect purchase IDs by the two grouping keys", "store|item|Source IDs", [
          ["East","Rice","3"],
          ["East","Tea","1, 2"]
        ]),
        table("Result", "store|item", [
          ["East","Rice"],
          ["East","Tea"]
        ]),
        "SELECT DISTINCT store, item gives the same pairs here. Grouping also lets us calculate one value per group in the next lesson.",
        recap("How the key changes the result", "Group by|Groups|Output rows", [
          ["GROUP BY store","East",1],
          ["GROUP BY store, item","East / Rice and East / Tea",2],
          ["GROUP BY id","1, 2 and 3",3]
        ])
      )
    ),
    lesson("count", "COUNT Variants", [1011,1012],
      "Compare COUNT(*), COUNT(column) and COUNT(DISTINCT column) on the same rows.",
      null,
      [
        "COUNT returns a whole number. Choose whether you want rows, known values or distinct known values.",
        table("Three ways to count", "SQL expression|What it counts", [
          ["COUNT(*)","Count every row, including rows with missing values."],
          ["COUNT(expression)","Count rows where the expression is non-NULL. Repeated values count again."],
          ["COUNT(DISTINCT expression)","Count each different non-NULL value once."]
        ]),
        "GROUP BY applies the same counting rules separately to each group.",
        "On empty input, a count without GROUP BY returns one row containing 0. Grouping by a column produces no groups and no rows."
      ],
      example("One total for the whole table", "Each row records a visit. A NULL member means the visitor was unidentified. Count all visits, identified visits and distinct members.",
        table("visits", "room|member", [
          ["A",7],
          ["A",7],
          ["B",null],
          ["B",8]
        ]),
        sql(`SELECT COUNT(*) AS visits,
       COUNT(member) AS identified,
       COUNT(DISTINCT member) AS people
FROM visits;`),
        table("Which visits contribute?", "room|member|COUNT(*)|COUNT(member)|COUNT(DISTINCT member)", [
          ["A",7,1,1,"Include 7"],
          ["A",7,1,1,"Already counted"],
          ["B",null,1,0,"Skip NULL"],
          ["B",8,1,1,"Include 8"]
        ]),
        table("Result", "visits|identified|people", [
          [4,3,2]
        ]),
        recap("Read the three results", "SQL expression|Question|Calculation|Result", [
          ["COUNT(*)","How many visits?","1 + 1 + 1 + 1",4],
          ["COUNT(member)","How many identified visits?","1 + 1 + 0 + 1",3],
          ["COUNT(DISTINCT member)","How many different members?","IDs 7 and 8",2]
        ])
      ),
      example("One total per room", "Count the same visits separately by room.",
        table("visits", "room|member", [
          ["A",7],
          ["A",7],
          ["B",null],
          ["B",8]
        ]),
        sql(`SELECT room, COUNT(*) AS visits,
       COUNT(member) AS identified,
       COUNT(DISTINCT member) AS people
FROM visits GROUP BY room ORDER BY room;`),
        table("Group the visits before counting", "room|Rows|Known IDs|Distinct known IDs", [
          ["A",2,"7, 7","7"],
          ["B",2,"8","8"]
        ]),
        table("Result", "room|visits|identified|people", [
          ["A",2,2,1],
          ["B",2,1,1]
        ]),
        "Room A has two visits by the same member. Room B has one identified visit and one anonymous visit.",
        "If WHERE removes every visit, COUNT(*) still returns 0 for the whole table. With GROUP BY there are no rooms to report.",
        recap("Empty input · WHERE room = 'Z'", "Aggregate|Grouping|Rows returned|Count", [
          ["COUNT(*)","None",1,0],
          ["COUNT(*)","GROUP BY room",0,"No row"]
        ])
      )
    ),
    lesson("sum", "SUM vs AVG", [1042,1037,65],
      "Compare the total with the mean and decide which values belong in the denominator.",
      null,
      [
        "SUM and AVG summarize a numeric expression across a group. Both include repeated values, ignore NULLs and return NULL when no known value exists.",
        table("What enters the calculation?", "Expression|Meaning", [
          ["SUM(value)","Add the non-NULL values. Zero contributes nothing to the sum."],
          ["AVG(value)","Divide the sum by the count of known values. A recorded zero counts in the denominator."],
          ["AVG(COALESCE(value, 0))","Replace each NULL with zero first. Every input row now contributes to the denominator."],
          ["WHERE value > (SELECT AVG(value) FROM records)","A scalar subquery is a query inside another query that supplies one value. Here each row is compared with the same overall mean."]
        ])
      ],
      example("Totals and means by account", "How does a missing amount affect the average?",
        table("movements", "account|amount", [
          ["A",8],
          ["A",8],
          ["A",-4],
          ["A",0],
          ["A",null],
          ["B",null]
        ]),
        sql(`SELECT account, SUM(amount) AS total, AVG(amount) AS mean,
       AVG(COALESCE(amount, 0)) AS filled_mean
FROM movements GROUP BY account ORDER BY account;`),
        table("Choose the divisor", "account|Total|Known values|All rows", [
          ["A","8 + 8 − 4 + 0 = 12",4,5],
          ["B",null,0,1]
        ]),
        table("Result", "account|total|mean|filled_mean", [
          ["A",12,3,2.4],
          ["B",null,null,0]
        ]),
        "The recorded zero counts. Filling the missing amount with zero changes the divisor for A from four to five."
      ),
      example("Pay above the company average", "Which employees earn strictly more than the company average, including their own pay?",
        table("employees", "employee_id|team_id|pay", [
          [1,8,90],
          [2,8,60],
          [3,9,100],
          [4,9,110]
        ]),
        sql(`SELECT employee_id
FROM employees
WHERE pay > (SELECT AVG(pay) FROM employees)
ORDER BY employee_id;`),
        table("One average for the whole company", "Total pay|Employees|AVG(pay)", [
          ["90 + 60 + 100 + 110 = 360",4,90]
        ]),
        table("Apply the same threshold to every row", "employee_id|pay|pay > 90", [
          [1,90,false],
          [2,60,false],
          [3,100,true],
          [4,110,true]
        ]),
        table("Result", "employee_id", [
          [3],
          [4]
        ]),
        "The inner SELECT returns one value. Employee 1 earns exactly that amount, so the strict comparison excludes them."
      )
    ),
    lesson("min", "Group Summaries", [1038,64,1044,1013],
      "Find the lowest and highest values and combine them with counts, totals and averages.",
      null,
      [
        "MIN and MAX compare one expression at a time. Each returns a value of the same type as its input.",
        table("Quick reference", "SQL|What it does", [
          ["MIN(value)","Return the smallest known value."],
          ["MAX(value)","Return the largest known value."],
          ["MAX(value) - MIN(value)","Calculate the range for numeric values."]
        ]),
        "For dates, compare from earliest to latest. For text, use the database sort order. Both functions skip NULLs and return NULL if there are no known values.",
        "Do the earliest date and the first zone alphabetically come from the same shipment? Compare the two rows one column at a time.",
        input("shipments", "ship_date|zone|rating", [
          ["2025-03-08","A",null],
          ["2025-03-03","Z",null]
        ]),
        sql(`SELECT MIN(ship_date) AS earliest,
       MAX(ship_date) AS latest,
       MIN(zone) AS min_zone,
       MAX(zone) AS max_zone,
       MIN(rating) AS min_rating,
       MAX(rating) AS max_rating
FROM shipments;`),
        table("Result", "earliest|latest|min_zone|max_zone|min_rating|max_rating", [
          ["2025-03-03","2025-03-08","A","Z",null,null]
        ]),
        "The earliest date comes from the second row, while the first zone alphabetically comes from the first row. Neither rating is known.",
        "Neither function selects a whole row. The columns of the row containing an extreme value require a separate matching step.",
        "Each group produces one row. Put several aggregates in the same SELECT to compare the same set of rows.",
        table("Multiple measures per group", "Expression|Meaning", [
          ["COUNT(*) - COUNT(value)","Count missing values by subtracting the known count from the row count."],
          ["SUM(value), AVG(value), MIN(value), MAX(value)","Return four summaries of the same group in four columns."]
        ]),
        "SUM, AVG, MIN and MAX skip NULL inputs and return NULL if there are no known values. A measured zero still counts."
      ],
      example("Minimum and maximum", "Find the lowest and highest reading per sensor.",
        table("readings", "sensor|value", [
          ["A",3],
          ["A",8],
          ["A",8],
          ["B",null]
        ]),
        sql(`SELECT sensor, MIN(value) AS lowest, MAX(value) AS highest
FROM readings GROUP BY sensor ORDER BY sensor;`),
        table("Known values per sensor", "sensor|Non-NULL readings|Known count", [
          ["A","3, 8, 8",3],
          ["B","None",0]
        ]),
        table("Result", "sensor|lowest|highest", [
          ["A",3,8],
          ["B",null,null]
        ]),
        "MAX returns the value 8. It does not identify which row produced it.",
        recap("Range of sensor A", "Expression|Meaning|Result", [
          ["MIN(value)","Compare known values and return the smallest.",3],
          ["MAX(value)","Return the largest. Tied values give one answer.",8],
          ["MAX(value) - MIN(value)","Distance between the endpoints.",5]
        ])
      ),
      example("One row per test batch", "How does a batch with some known readings compare with a batch containing only NULL?",
        table("tests", "batch|reading", [
          ["A",0],
          ["A",6],
          ["A",6],
          ["A",null],
          ["B",null]
        ]),
        sql(`SELECT batch, COUNT(*) AS rows_seen, COUNT(reading) AS known,
       SUM(reading) AS total, AVG(reading) AS mean,
       MIN(reading) AS low, MAX(reading) AS high
FROM tests GROUP BY batch ORDER BY batch;`),
        table("Inputs to the numeric aggregates", "batch|Non-NULL readings|NULL rows", [
          ["A","0, 6, 6",1],
          ["B","None",1]
        ]),
        table("Result", "batch|rows_seen|known|total|mean|low|high", [
          ["A",4,3,12,4,0,6],
          ["B",1,0,null,null,null,null]
        ]),
        recap("How the four aggregates read batch A", "SQL expression|Calculation|Result", [
          ["SUM(reading)","0 + 6 + 6",12],
          ["AVG(reading)","12 / 3",4],
          ["MIN(reading)","Smallest known reading",0],
          ["MAX(reading)","Largest known reading",6]
        ])
      )
    ),
    lesson("having", "WHERE vs. HAVING", [1014,1030,2],
      "Filter individual rows before grouping and group totals afterward.",
      null,
      [
        "WHERE tests input rows. HAVING tests groups after aggregation. Only TRUE passes either filter.",
        table("Logical order of filtering", "Expression|Meaning", [
          ["WHERE row_condition","Remove individual rows before computing totals or counts."],
          ["GROUP BY group_key","Form groups from the remaining rows."],
          ["HAVING COUNT(*) >= minimum_count","Keep groups with at least the required number of rows."]
        ]),
        "A group count does not exist during WHERE. Repeat its aggregate expression in HAVING. You may use its output alias in ORDER BY.",
        "For a requirement such as “both A and B,” first restrict rows to those two labels. A group with two distinct labels then has both, even if A repeats."
      ],
      example("Find customers with at least two paid orders", "Count paid orders by customer. Return only customers whose paid count is two or greater.",
        table("orders", "customer_id|order_id|status", [
          [1,10,"paid"],
          [1,11,"paid"],
          [2,12,"pending"],
          [3,13,"paid"]
        ]),
        sql(`SELECT customer_id, COUNT(*) AS paid_count
FROM orders
WHERE status = 'paid'
GROUP BY customer_id
HAVING COUNT(*) >= 2;`),
        table("Orders after WHERE", "customer_id|order_id|status", [
          [1,10,"paid"],
          [1,11,"paid"],
          [3,13,"paid"]
        ]),
        table("Groups before HAVING", "customer_id|paid_count", [
          [1,2],
          [3,1]
        ]),
        table("Result", "customer_id|paid_count", [
          [1,2]
        ]),
        "Customer 2 disappears at WHERE because its only order is pending. Customer 3 reaches GROUP BY and disappears at HAVING with one paid order. Customer 1 survives both tests.",
        recap("Which rows survive?", "Stage|What it filters|Example", [
          ["WHERE","Individual orders","status = 'paid'"],
          ["GROUP BY","Forms groups","customer_id"],
          ["HAVING","Completed groups","COUNT(*) >= 2"]
        ])
      ),
      example("Require both channels", "Which shop recorded both web and desk orders?",
        table("orders", "shop|channel", [
          ["A","web"],
          ["A","web"],
          ["B","web"],
          ["B","desk"],
          ["A","phone"]
        ]),
        sql(`SELECT shop FROM orders
WHERE channel IN ('web', 'desk')
GROUP BY shop HAVING COUNT(DISTINCT channel) = 2
ORDER BY shop;`),
        table("Orders after WHERE", "shop|channel", [
          ["A","web"],
          ["A","web"],
          ["B","web"],
          ["B","desk"]
        ]),
        table("Eligible channel counts", "shop|rows|distinct channels", [
          ["A",2,1],
          ["B",2,2]
        ]),
        table("Result", "shop", [
          ["B"]
        ])
      )
    ),
    lesson("with-basics", "Basic CTEs", [1033,1057],
      "Use WITH to name a result and query it in a second step.",
      null,
      [
        "A common table expression (CTE) names the result of a query for use within one SQL statement. Define it with WITH, then read its columns in the main query.",
        table("Naming a query result", "Expression|Meaning", [
          ["WITH step AS (SELECT ...)","Choose a name such as step and enclose its query in parentheses."],
          ["SELECT ... FROM step","Read the columns returned by the named query. Give calculated columns aliases inside the CTE."],
          ["WITH first_step AS (...), next_step AS (...)","Separate definitions with commas. A later step can read an earlier one."]
        ]),
        "The names expire when the statement ends. SELECT * keeps every column from the input. You can add another expression after a comma."
      ],
      example("Count the groups", "How many shops reached 50 units?",
        table("sales", "shop|units", [
          ["A",20],
          ["A",35],
          ["B",40]
        ]),
        sql(`WITH totals AS (
    SELECT shop, SUM(units) AS sold
    FROM sales GROUP BY shop
)
SELECT COUNT(*) AS shops FROM totals WHERE sold >= 50;`),
        table("totals", "shop|sold", [
          ["A",55],
          ["B",40]
        ]),
        table("After sold >= 50", "shop|sold", [
          ["A",55]
        ]),
        table("Result", "shops", [
          [1]
        ])
      ),
      example("Average the daily totals", "What is the mean daily revenue across days with orders?",
        table("orders", "day|amount", [
          ["Mon",3],
          ["Mon",7],
          ["Tue",2]
        ]),
        sql(`WITH daily AS (
    SELECT day, SUM(amount) AS total
    FROM orders
    GROUP BY day
)
SELECT AVG(total) AS daily_mean
FROM daily;`),
        table("daily", "day|total", [
          ["Mon",10],
          ["Tue",2]
        ]),
        table("Result", "daily_mean", [
          [6]
        ]),
        "Each day contributes once. Averaging the daily totals gives (10 + 2) / 2 = 6. Averaging the three orders directly would give 4."
      )
    ),
    lesson("ratios", "Conditional Aggregation", [5,12],
      "Count or sum selected rows with CASE. Compare the optional FILTER shorthand.",
      null,
      [
        "CASE chooses the value passed to an aggregate for each row. PostgreSQL also supports FILTER to restrict the input of a single aggregate.",
        table("Conditional counts and amounts", "Expression|Meaning", [
          ["WHERE condition","Restrict the input shared by every aggregate."],
          ["SUM(CASE WHEN condition THEN 1 ELSE 0 END)","Add one for each match and zero for every other row."],
          ["COUNT(CASE WHEN condition THEN 1 END)","Return 1 for a match and NULL otherwise. COUNT skips the NULLs."],
          ["COUNT(*) FILTER (WHERE condition)","Count only rows where the condition is true."],
          ["SUM(value) FILTER (WHERE condition)","Add known values from qualifying rows."],
          ["SUM(CASE WHEN condition THEN value ELSE 0 END)","Contribute zero for nonqualifying rows. Matching NULL values still stay NULL."]
        ]),
        "On empty input without GROUP BY, both counts return 0 and SUM returns NULL. For a nonempty group with no matches, SUM with ELSE 0 returns 0. Use CASE when your database does not support FILTER.",
        "For a percentage, multiply the qualifying count by 100.0 before dividing by the eligible count. Use NULLIF on a zero denominator to return NULL."
      ],
      example("Three ways to count the same payments", "Count settled payments per account. Each row represents one payment.",
        table("payments", "account_id|payment_id|status", [
          [1,11,"settled"],
          [1,12,"failed"],
          [1,13,"settled"],
          [2,14,"failed"]
        ]),
        sql(`SELECT account_id,
       SUM(CASE WHEN status = 'settled' THEN 1 ELSE 0 END) AS sum_case,
       COUNT(CASE WHEN status = 'settled' THEN 1 END) AS count_case,
       COUNT(*) FILTER (WHERE status = 'settled') AS filtered
FROM payments
GROUP BY account_id
ORDER BY account_id;`),
        table("Inputs to the three aggregates", "account_id|payment_id|SUM input|COUNT input|passes FILTER?", [
          [1,11,1,1,true],
          [1,12,0,null,false],
          [1,13,1,1,true],
          [2,14,0,null,false]
        ]),
        table("Result", "account_id|sum_case|count_case|filtered", [
          [1,2,2,2],
          [2,0,0,0]
        ]),
        "Each account keeps its row. Adding ELSE 0 inside COUNT would also count failed payments because zero is a known value. A query-wide WHERE would remove account 2 entirely."
      ),
      example("Signed movements", "Find the net amount and the number of refunds.",
        table("ledger", "kind|amount", [
          ["sale",10],
          ["refund",3],
          ["sale",7]
        ]),
        sql(`SELECT SUM(CASE WHEN kind = 'refund' THEN -amount
                ELSE amount END) AS net,
       SUM(CASE WHEN kind = 'refund' THEN 1 ELSE 0 END) AS refunds
FROM ledger;`),
        table("Contributions before aggregation", "kind|amount|CASE amount|Matches refund filter?", [
          ["sale",10,10,false],
          ["refund",3,-3,true],
          ["sale",7,7,false]
        ]),
        table("Result", "net|refunds", [
          [14,1]
        ]),
        recap("Count sales", "Expression|Meaning|Result", [
          ["COUNT(*)","Every entry",3],
          ["COUNT(*) FILTER (WHERE kind = 'sale')","Only sales",2],
          ["SUM(CASE WHEN kind = 'sale' THEN 1 ELSE 0 END)","Add one for each sale",2]
        ])
      )
    ),
    lesson("quality", "Find Duplicate Keys", [105],
      "Normalize business keys and use HAVING to find repeated values.",
      guide("Which business keys occur more than once?",
        ["Normalize the key and exclude invalid values.","Group by the normalized key.","Keep counts above one."],
        "Grouping by a unique row ID prevents duplicates from meeting."),
      [
        "A business key identifies one entity across imports. Normalize the key before counting how many rows share it.",
        table("Find repeated keys", "Expression|Meaning", [
          ["NULLIF(LOWER(TRIM(raw_key)), '') AS clean_key","Trim a case-insensitive key, convert it to lowercase and treat blank text as NULL."],
          ["WHERE clean_key IS NOT NULL","In the next query, exclude unknown keys so unrelated records do not form a group."],
          ["GROUP BY clean_key HAVING COUNT(*) > 1","Return one row for each repeated key."]
        ])
      ],
      example("Count collisions before removing duplicates", "Which normalized contacts appear more than once?",
        table("contacts", "id|email", [
          [1," A@x "],
          [2,"a@x"],
          [3," "],
          [4,"b@x"]
        ]),
        sql(`SELECT LOWER(TRIM(email)) AS email_key, COUNT(*) AS copies
FROM contacts WHERE TRIM(email) <> ''
GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1
ORDER BY email_key;`),
        table("Normalize before grouping", "id|LOWER(TRIM(email))|Keep?", [
          [1,"a@x",true],
          [2,"a@x",true],
          [3,"''",false],
          [4,"b@x",true]
        ]),
        table("Group counts before HAVING", "email_key|copies", [
          ["a@x",2],
          ["b@x",1]
        ]),
        table("Result", "email_key|copies", [
          ["a@x",2]
        ])
      )
    ),
    lesson("count-join", "Zero Counts with LEFT JOIN", [1019,1040],
      "Count matches per key, including parents without children and calendar dates without events.",
      guide("Should inactive entities appear with zero?",
        ["Start with the complete directory.","LEFT JOIN eligible events.","Group by the left key and count a right-side ID."],
        "COUNT(*) counts the placeholder row."),
      [
        "When a LEFT JOIN finds no match, it still emits a row. Here right_id is a required ID from the right table and right_value is an attribute that may be NULL.",
        table("Count within each left key", "Expression|Meaning", [
          ["COUNT(*)","Count joined rows. An unmatched left row counts once."],
          ["COUNT(right_id)","Count matches, including repeated matches. An unmatched left row contributes zero."],
          ["COUNT(right_value)","Count only matches with a known attribute."],
          ["COUNT(DISTINCT right_value)","Count each different known attribute once."]
        ]),
        "If a later join repeats a matched record, COUNT(DISTINCT right_id) counts each right record once."
      ],
      example("Attendance versus attendance records", "Include empty classes and distinguish check-ins from known attendees.",
        table("classes", "class_id", [
          [1],
          [2]
        ]),
        table("visits", "id|class_id|student", [
          [10,1,7],
          [11,1,7],
          [12,1,null]
        ]),
        sql(`SELECT c.class_id, COUNT(*) AS joined_rows, COUNT(v.id) AS visits,
       COUNT(v.student) AS identified, COUNT(DISTINCT v.student) AS people
FROM classes c LEFT JOIN visits v USING (class_id)
GROUP BY c.class_id ORDER BY c.class_id;`),
        table("After LEFT JOIN", "class_id|visit id|student", [
          [1,10,7],
          [1,11,7],
          [1,12,null],
          [2,null,null]
        ]),
        table("Result", "class_id|joined_rows|visits|identified|people", [
          [1,3,3,2,1],
          [2,1,0,0,0]
        ]),
        "Student 7 checked in twice. The anonymous visit counts toward visits alone among the three right-side measures. Class 2 has one placeholder row with every right-side field NULL.",
        recap("Which column should you count?", "SQL expression|Counts|Class 1|Class 2", [
          ["COUNT(*)","Joined rows, including placeholders",3,1],
          ["COUNT(v.id)","Actual visits",3,0],
          ["COUNT(v.student)","Visits with a known student",2,0],
          ["COUNT(DISTINCT v.student)","Different known students",1,0]
        ])
      ),
      example("Include quiet days", "How many payments arrived each day? The calendar has one row per reporting date. Each payment has a unique, non-NULL ID.",
        table("calendar", "day", [
          ["2025-06-01"],
          ["2025-06-02"],
          ["2025-06-03"]
        ]),
        table("payments", "id|paid_day", [
          [11,"2025-06-01"],
          [12,"2025-06-01"],
          [13,"2025-06-03"]
        ]),
        sql(`SELECT c.day, COUNT(p.id) AS payments
FROM calendar c
LEFT JOIN payments p ON p.paid_day = c.day
GROUP BY c.day
ORDER BY c.day;`),
        table("After LEFT JOIN", "c.day|p.id|p.paid_day", [
          ["2025-06-01",11,"2025-06-01"],
          ["2025-06-01",12,"2025-06-01"],
          ["2025-06-02",null,null],
          ["2025-06-03",13,"2025-06-03"]
        ]),
        table("Result", "day|payments", [
          ["2025-06-01",2],
          ["2025-06-02",0],
          ["2025-06-03",1]
        ]),
        "June 2 survives because it appears in the calendar. COUNT(p.id) skips its NULL payment ID. COUNT(*) would count the placeholder row."
      )
    ),
    lesson("time-buckets", "Monthly Totals", [1028],
      "Group dates by month without merging the same month across years.",
      guide("Do all events in a calendar month belong together?",
        ["Convert each date to its month start.","Group by that key and the reporting entity."],
        "Month numbers alone mix different years."),
      [
        "Compute the start of the month for each date before grouping. Use the same expression in SELECT and GROUP BY.",
        table("Choose a month key", "Expression|Meaning", [
          ["CAST(DATE_TRUNC('month', day) AS DATE)","Keep the year and month together as the first day of the month."],
          ["EXTRACT(MONTH FROM day)","Return a number from 1 to 12. Use this alone only for a single year or when combining years intentionally."],
          ["SUM(amount)","Add the amounts in each month that has input rows."]
        ])
      ],
      example("Group by a month", "Combine sales across different days of the same month.",
        table("daily_sales", "day|amount", [
          ["2025-01-01",5],
          ["2025-01-20",7],
          ["2025-02-01",9]
        ]),
        sql(`SELECT CAST(DATE_TRUNC('month', day) AS DATE) AS month_start,
       SUM(amount) AS total
FROM daily_sales
GROUP BY CAST(DATE_TRUNC('month', day) AS DATE)
ORDER BY month_start;`),
        table("CAST(DATE_TRUNC('month', day) AS DATE) before grouping", "day|month_start|amount", [
          ["2025-01-01","2025-01-01",5],
          ["2025-01-20","2025-01-01",7],
          ["2025-02-01","2025-02-01",9]
        ]),
        table("Result", "month_start|total", [
          ["2025-01-01",12],
          ["2025-02-01",9]
        ])
      )
    ),
    lesson("two-stage", "Count Histograms", [1,16],
      "Count events per entity, then count how many entities have each total.",
      guide("How many entities have each event count?",
        ["First count events per entity in a CTE.","Then group by that count and count entities."],
        "Include zero-event entities in the first step when required."),
      [
        "A histogram counts how often each value occurs. When the value itself is a count, compute it first and then group those counts.",
        table("Two levels of aggregation", "Expression|Meaning", [
          ["GROUP BY entity_id","In a CTE, form one group per entity."],
          ["COUNT(*) AS event_count","Return one count for each entity represented in the input."],
          ["GROUP BY event_count","In the outer query, group entities that have the same count."],
          ["COUNT(*) AS entity_count","Count the entities in each group of equal counts."]
        ]),
        "To include entities with zero events, start with a complete entity list and LEFT JOIN the events. Count a required event ID in the first step."
      ],
      example("Distribution of support workload", "How many active agents closed one, two or more cases? Show each observed count.",
        table("closed_cases", "agent|case_id", [
          ["A",1],
          ["A",2],
          ["B",3],
          ["C",4],
          ["C",5]
        ]),
        sql(`WITH workload AS (
  SELECT agent, COUNT(*) AS cases FROM closed_cases GROUP BY agent
)
SELECT cases, COUNT(*) AS agents
FROM workload GROUP BY cases ORDER BY cases;`),
        table("workload", "agent|cases", [
          ["A",2],
          ["B",1],
          ["C",2]
        ]),
        table("Result", "cases|agents", [
          [1,1],
          [2,2]
        ]),
        recap("Two levels of counting", "SQL expression|Grouping key|One row per", [
          ["COUNT(*) AS cases","GROUP BY agent","Agent"],
          ["COUNT(*) AS agents","GROUP BY cases","Observed workload"]
        ]),
        "To include agents with no cases, start with the roster and count matched case IDs after a LEFT JOIN."
      )
    ),
    lesson("pivot", "Rows to Columns", [80],
      "Turn categories into columns and see when a WHERE clause drops an entire group.",
      guide("Should each category become a column?",
        ["Group by the output key.","Put one CASE inside each aggregate."],
        "A global WHERE can remove the whole group."),
      [
        "A pivot turns category values into columns. First choose the key for each output row. Then choose which values belong in each column and how to combine them.",
        table("One calculation per output column", "Expression|Meaning", [
          ["GROUP BY entity_id","Produce one row for each key that survives WHERE."],
          ["CASE WHEN condition THEN value END","Return the value for a match and NULL otherwise."],
          ["MAX(CASE WHEN condition THEN value END)","Take the largest matching non-NULL value. If there is none, return NULL."],
          ["MAX(value) FILTER (WHERE condition)","Apply the condition to this MAX alone. It gives the same result as the CASE expression above."],
          ["MIN(value) FILTER (WHERE condition)","Take the smallest matching non-NULL value. For text, the database uses its text sort order."]
        ]),
        "With one known value per key and category, MIN and MAX return the same value. With several values, the choice matters."
      ],
      example("Keep every account", "Show one row for every account in contacts, with separate email and phone columns. Each account has at most one value of each kind.",
        table("contacts", "acct|kind|value", [
          [1,"email","a@example.org"],
          [1,"phone","555"],
          [2,"phone","999"],
          [3,"fax","888"]
        ]),
        sql(`SELECT acct,
       MAX(CASE WHEN kind = 'email' THEN value END) AS email,
       MAX(CASE WHEN kind = 'phone' THEN value END) AS phone
FROM contacts
GROUP BY acct
ORDER BY acct;`),
        table("What each row contributes to MAX", "acct|kind|email input|phone input", [
          [1,"email","a@example.org",null],
          [1,"phone",null,"555"],
          [2,"phone",null,"999"],
          [3,"fax",null,null]
        ]),
        table("Result · all accounts", "acct|email|phone", [
          [1,"a@example.org","555"],
          [2,null,"999"],
          [3,null,null]
        ]),
        "For account 1, each MAX picks the one known value in its column. Account 2 has only a phone. Account 3 still forms a group because its fax row reaches GROUP BY, even though both CASE expressions return NULL."
      ),
      example("What changes if we add WHERE?", "Use the same four contacts. Which accounts remain if we keep only email and phone rows before grouping?",
        table("contacts", "acct|kind|value", [
          [1,"email","a@example.org"],
          [1,"phone","555"],
          [2,"phone","999"],
          [3,"fax","888"]
        ]),
        sql(`SELECT acct,
       MAX(CASE WHEN kind = 'email' THEN value END) AS email,
       MAX(CASE WHEN kind = 'phone' THEN value END) AS phone
FROM contacts
WHERE kind IN ('email', 'phone')
GROUP BY acct
ORDER BY acct;`),
        table("After WHERE, before GROUP BY", "acct|kind|value", [
          [1,"email","a@example.org"],
          [1,"phone","555"],
          [2,"phone","999"]
        ]),
        table("Result · accounts with email or phone", "acct|email|phone", [
          [1,"a@example.org","555"],
          [2,null,"999"]
        ]),
        "WHERE removes the only row for account 3. With no row left to group, SQL cannot produce a result for that account.",
        recap("Three ways to apply a condition", "Method|What changes|Account 3", [
          ["WHERE kind IN ('email', 'phone')","Removes rows before grouping.","No output row"],
          ["MAX(CASE WHEN … THEN value END)","Each nonmatch contributes NULL to that column.","NULL email, NULL phone"],
          ["MAX(value) FILTER (WHERE …)","Each aggregate skips its own nonmatches.","NULL email, NULL phone"]
        ])
      )
    ),
    lesson("weighted", "Weighted Averages", [18,86],
      "Weight each group by its size to recover the overall average or rate.",
      guide("Do source rows represent different amounts of data?",
        ["Sum the weighted contributions.","Divide by the matching sum of weights."],
        "A simple average gives small and large groups equal weight."),
      [
        "A simple average gives each known value equal weight. A weighted average lets some values represent more observations. Here value is a measurement and weight is its contribution to the total weight.",
        table("Choosing the denominator", "Expression|Meaning", [
          ["AVG(rate)","Give each known group rate equal weight."],
          ["CAST(SUM(successes) AS NUMERIC) / NULLIF(SUM(trials), 0)","Divide total successes by total trials. Each trial has equal weight."],
          ["SUM(CAST(value AS NUMERIC) * weight) / NULLIF(SUM(weight), 0)","Divide the sum of weighted values by total weight. A zero total weight gives NULL."]
        ]),
        "Use the same eligible rows in both sums. Exclude missing measurements and their weights together.",
        input("Group totals", "group_id|successes|trials", [
          ["A",1,2],
          ["B",9,10]
        ]),
        table("Equal weight per group or per trial?", "SQL expression|Question|Calculation|Result", [
          ["AVG(CAST(successes AS NUMERIC) / trials)","Mean group rate","(0.5 + 0.9) / 2","70%"],
          ["CAST(SUM(successes) AS NUMERIC) / SUM(trials)","Overall success rate","(1 + 9) / (2 + 10)","83.33%"]
        ]),
        table("From value frequencies to an average", "Value|Frequency|Value × frequency", [
          [2,3,6],
          [8,1,8],
          ["Weighted mean",4,"14 / 4 = 3.5"]
        ])
      ],
      example("Fleet-wide failure percentage", "Combine depot failure percentages, ignoring depots with unknown rates or nonpositive volumes.",
        table("depots", "depot|volume|pct", [
          ["A",10,50],
          ["B",90,10],
          ["C",100,null]
        ]),
        sql(`SELECT AVG(pct) AS mean_depot_pct,
       CAST(SUM(volume * pct) AS NUMERIC) / NULLIF(SUM(volume), 0) AS item_pct
FROM depots
WHERE pct IS NOT NULL AND volume > 0;`),
        table("Eligible volumes", "depot|items|failures", [
          ["A",10,5],
          ["B",90,9]
        ]),
        table("Result", "mean_depot_pct|item_pct", [
          [30,14]
        ]),
        "A contributes 5 failures and B contributes 9. The average depot has a 30% rate, while 14 of 100 measured items failed. If raw failed counts exist, divide their total by the measured volume directly."
      )
    ),
    lesson("conversion", "Conversion Rates", [14],
      "Define eligible events, count successes and divide safely.",
      guide("What fraction of eligible events converted?",
        ["Count outcomes and opportunities separately.","Divide with a decimal numerator and NULLIF."],
        "Filtering to successes before counting also removes opportunities."),
      [
        table("Build a rate", "Expression|Meaning", [
          ["SUM(CASE WHEN condition THEN 1 ELSE 0 END)","Count qualifying events within each group."],
          ["CAST(successes AS NUMERIC) / NULLIF(attempts, 0)","Return a fraction, or NULL with no opportunities."],
          ["100.0 * successes / NULLIF(attempts, 0)","Return a percentage. Round only the final value."]
        ])
      ],
      example("Compute sales per view for each store", "Keep stores that appear in the event table, including those with sales and zero views.",
        table("events", "store_id|kind", [
          [1,"sale"],
          [1,"sale"],
          [1,"view"],
          [1,"view"],
          [1,"view"],
          [1,"view"],
          [1,"view"],
          [1,"view"],
          [1,"view"],
          [1,"view"],
          [2,"view"],
          [2,"view"],
          [2,"view"],
          [2,"view"],
          [3,"sale"]
        ]),
        sql(`WITH counts AS (
    SELECT store_id,
           SUM(CASE WHEN kind = 'sale' THEN 1 ELSE 0 END) AS sales,
           SUM(CASE WHEN kind = 'view' THEN 1 ELSE 0 END) AS views
    FROM events GROUP BY store_id
)
SELECT store_id, CAST(sales AS NUMERIC) / NULLIF(views, 0) AS sales_per_view
FROM counts ORDER BY store_id;`),
        table("counts", "store_id|sales|views", [
          [1,2,8],
          [2,0,4],
          [3,1,0]
        ]),
        table("Result", "store_id|sales_per_view", [
          [1,0.25],
          [2,0],
          [3,null]
        ]),
        "Store 2 has a measured rate of zero. Store 3 has no valid denominator. Confirm which sales are eligible before combining rates across stores."
      )
    ),
    lesson("join-fanout", "Avoiding Join Fanout", [108],
      "Aggregate each side before joining so repeated matches do not inflate totals.",
      guide("Do several detail tables each repeat a parent key?",
        ["Aggregate each detail table to one row per parent.","Join those totals to the parent keys."],
        "SUM(DISTINCT amount) loses equal amounts from different transactions."),
      [
        "Join cardinality describes how many rows can match a key. If one key has m matches on one side and n on the other, joining on that key alone produces m × n pairs.",
        table("Preventing repeated contributions", "Operation|Effect", [
          ["JOIN before aggregation","Each measure can repeat once for every match on the other side."],
          ["GROUP BY shared_key","Summarize each detail table separately to one row per key before joining."],
          ["LEFT JOIN","Start with the complete key list to retain keys with no details."],
          ["COALESCE(total, 0)","Use zero for an absent total only if that is the reporting rule."]
        ]),
        "Define both totals in one WITH clause by separating the named queries with a comma."
      ],
      example("Compute units and payments per order", "Return total units and payments for every order, including orders without detail rows.",
        table("orders", "order_id", [
          [10],
          [11]
        ]),
        table("items", "order_id|line_id|quantity", [
          [10,1,2],
          [10,2,1]
        ]),
        table("payments", "order_id|payment_id|amount", [
          [10,41,60],
          [10,42,40]
        ]),
        sql(`SELECT order_id, line_id, quantity, payment_id, amount
FROM items JOIN payments USING (order_id)
ORDER BY order_id, line_id, payment_id;`),
        table("Raw join · each detail appears twice", "order_id|line_id|quantity|payment_id|amount", [
          [10,1,2,41,60],
          [10,1,2,42,40],
          [10,2,1,41,60],
          [10,2,1,42,40]
        ]),
        table("Summing the raw join double-counts both measures", "order_id|SUM(quantity)|SUM(amount)", [
          [10,6,200]
        ]),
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
        table("item_totals", "order_id|units", [
          [10,3]
        ]),
        table("payment_totals", "order_id|paid", [
          [10,100]
        ]),
        table("Output at order grain", "order_id|units|paid", [
          [10,3,100],
          [11,0,0]
        ]),
        recap("Compare totals for order 10", "Method|Rows for order 10|Units|Paid", [
          ["JOIN before SUM",4,6,200],
          ["SUM before JOIN",1,3,100]
        ])
      )
    ),
    lesson("event-pairing", "Event Pairing", [1113],
      "Match the start and end of each attempt before calculating elapsed time.",
      guide("Do two rows describe the start and end of the same attempt?",
        ["Identify one attempt, including its owner if IDs repeat.","Put both times on one row and drop incomplete pairs.","Subtract the times before averaging across attempts."],
        "Pairing only by machine can match a start to another job’s finish. Include every column that identifies one attempt."),
      [
        table("Two ways to pair events", "Expression|Meaning", [
          ["MAX(CASE WHEN kind = 'start' THEN minute END)","Pick the start minute within each attempt. Repeat for the end."],
          ["JOIN events e ON s.machine = e.machine AND s.job = e.job","Match each start row to its end using both key columns. Restrict each side to its event type."],
          ["end_min - start_min","Compute one duration per complete pair."],
          ["AVG(end_min - start_min)","Give each completed attempt equal weight."]
        ]),
        "Both approaches assume at most one start and one end per attempt. If a job can retry, include the attempt number in the key."
      ],
      example("Average processing time per machine", "Events use minutes from midnight on one day. Job IDs can repeat across machines. Average only completed jobs and omit machines with no completed jobs.",
        table("events", "machine|job|kind|minute", [
          ["A",1,"start",2],["A",2,"start",3],["A",1,"end",8],["A",2,"end",13],
          ["B",1,"start",4],["B",1,"end",9],["B",2,"start",12]
        ]),
        sql(`WITH paired AS (
    SELECT machine, job,
           MAX(CASE WHEN kind = 'start' THEN minute END) AS start_min,
           MAX(CASE WHEN kind = 'end' THEN minute END) AS end_min
    FROM events
    GROUP BY machine, job
)
SELECT machine, AVG(end_min - start_min) AS avg_minutes
FROM paired
WHERE start_min IS NOT NULL AND end_min IS NOT NULL
GROUP BY machine
ORDER BY machine;`),
        table("paired", "machine|job|start_min|end_min", [
          ["A",1,2,8],["A",2,3,13],["B",1,4,9],["B",2,12,null]
        ]),
        table("Completed jobs", "machine|job|Minutes", [
          ["A",1,6],["A",2,10],["B",1,5]
        ]),
        table("Result", "machine|avg_minutes", [["A",8],["B",5]]),
        "A’s jobs overlap in time. Pairing on machine and job keeps them separate, giving (6 + 10) / 2 = 8. B’s unfinished job contributes no duration."
      ),
      example("Pair the same jobs with a self join", "Return each complete job and its duration using the same event log.",
        table("events", "machine|job|kind|minute", [
          ["A",1,"start",2],["A",2,"start",3],["A",1,"end",8],["A",2,"end",13],
          ["B",1,"start",4],["B",1,"end",9],["B",2,"start",12]
        ]),
        sql(`SELECT s.machine, s.job, e.minute - s.minute AS duration
FROM events s
JOIN events e ON e.machine = s.machine AND e.job = s.job
WHERE s.kind = 'start' AND e.kind = 'end'
ORDER BY s.machine, s.job;`),
        table("Matched start and end events", "machine|job|s.minute|e.minute", [
          ["A",1,2,8],["A",2,3,13],["B",1,4,9]
        ]),
        table("Result", "machine|job|duration", [["A",1,6],["A",2,10],["B",1,5]]),
        "The inner join has no end row for B’s job 2. Matching on job alone would also pair A’s start with B’s end for job 1."
      )
    )
  ]),
  chapter("subqueries", "Set Logic", "Test membership with subqueries, combine result sets and match every requirement.", [
    lesson("exists", "EXISTS vs NOT EXISTS", [1032],
      "Check whether at least one matching row exists.",
      null,
      [
        "EXISTS tests whether a subquery produces any row. To check for a match with the current outer row, reference its key inside the subquery.",
        table("Testing for a match", "Expression|Meaning", [
          ["EXISTS (SELECT 1 FROM records WHERE condition)","True if at least one row satisfies the condition."],
          ["NOT EXISTS (SELECT 1 FROM records WHERE condition)","True if no row satisfies it."]
        ]),
        "SELECT 1 supplies a constant for each matching row. The value itself has no effect. Multiple matches give one Boolean decision per outer row.",
        table("What is inside EXISTS?", "Inner query result|EXISTS|Reason", [
          ["No rows",false,"There is no match."],
          ["One row containing NULL",true,"The row exists."],
          ["One row containing 1",true,"The value is immaterial."]
        ])
      ],
      example("Test for a missing match", "Which workshops have no matching booking?",
        table("workshops", "id", [
          [1],
          [2],
          [3]
        ]),
        table("bookings", "workshop_id", [
          [2],
          [null]
        ]),
        sql(`SELECT w.id
FROM workshops w
WHERE NOT EXISTS (
    SELECT 1 FROM bookings b WHERE b.workshop_id = w.id
)
ORDER BY w.id;`),
        table("Check for a booking before NOT EXISTS", "w.id|Matching bookings|EXISTS", [
          [1,0,false],
          [2,1,true],
          [3,0,false]
        ]),
        "Workshops 1 and 3 survive. The NULL booking matches no workshop under ordinary equality.",
        table("Result", "id", [
          [1],
          [3]
        ])
      )
    ),
    lesson("membership", "IN vs NOT IN", [1021],
      "Check membership and predict the effect of a NULL in the list.",
      null,
      [
        "IN tests whether a value occurs in a single column. NOT IN negates that test, so an unknown result stays unknown.",
        table("Membership tests", "Expression|Meaning", [
          ["value IN (SELECT candidate FROM candidates)","True if any candidate equals the value. False for an empty list."],
          ["value NOT IN (SELECT candidate FROM candidates)","True if every comparison is unequal. True for an empty list."],
          ["NOT EXISTS (SELECT 1 FROM candidates WHERE candidate = value)","True if the query finds no matching row."]
        ]),
        "With no equal value and a NULL in the list, NOT IN gives UNKNOWN. WHERE keeps only TRUE."
      ],
      example("Blocked accounts", "Why does NOT IN return NULL for accounts 1 and 3 but false for account 2?",
        table("accounts", "id", [
          [1],
          [2],
          [3]
        ]),
        table("blocked", "id", [
          [2],
          [null]
        ]),
        sql(`SELECT a.id,
       a.id IN (SELECT id FROM blocked) AS listed,
       a.id NOT IN (SELECT id FROM blocked) AS via_not_in,
       NOT EXISTS (SELECT 1 FROM blocked b WHERE b.id = a.id) AS via_anti
FROM accounts a
ORDER BY a.id;`),
        "The SELECT shows all three accounts. Read via_not_in as a.id <> 2 AND a.id <> NULL. Both comparisons must be TRUE to rule out every blocked ID. Comparing a value with NULL using <> gives UNKNOWN, displayed as NULL.",
        table("via_not_in · different from both IDs?", "a.id|a.id <> 2|a.id <> NULL|via_not_in", [
          [1,"TRUE","UNKNOWN","TRUE AND UNKNOWN → UNKNOWN"],
          [2,"FALSE","UNKNOWN","FALSE AND UNKNOWN → FALSE"],
          [3,"TRUE","UNKNOWN","TRUE AND UNKNOWN → UNKNOWN"]
        ]),
        "IDs 1 and 3 differ from 2, but the missing ID could be either one. For ID 2, the known match settles the question. One FALSE makes the entire AND false, regardless of the missing ID.",
        "IN combines equality tests with OR. NOT EXISTS asks whether the inner WHERE found zero matching rows. Only TRUE counts as a match.",
        table("listed and via_anti · two ways to check for a match", "a.id|a.id = 2|a.id = NULL|listed (OR)|Matching rows|via_anti", [
          [1,"FALSE","UNKNOWN","UNKNOWN",0,true],
          [2,"TRUE","UNKNOWN","TRUE",1,false],
          [3,"FALSE","UNKNOWN","UNKNOWN",0,true]
        ]),
        table("Result", "id|listed|via_not_in|via_anti", [
          [1,null,null,true],
          [2,true,false,false],
          [3,null,null,true]
        ]),
        "WHERE keeps only TRUE. If you use these conditions as filters instead of displaying them, the results differ.",
        recap("Which IDs would pass WHERE?", "Filter|IDs kept|Why", [
          ["WHERE a.id NOT IN (SELECT id FROM blocked)","None","No row has TRUE in via_not_in."],
          ["WHERE NOT EXISTS (SELECT 1 FROM blocked b WHERE b.id = a.id)","1, 3","Only account 2 has a matching row."]
        ])
      )
    ),
    lesson("union", "UNION vs UNION ALL", [1103],
      "Stack compatible results and decide whether to keep duplicates.",
      null,
      [
        "Set operators combine complete SELECT results by column position. Both inputs need the same number of columns with compatible types. The first query supplies the output labels.",
        table("Combining rows", "Operator|Rule", [
          ["UNION","Keep each row found in either result once."],
          ["UNION ALL","Add the number of copies in the two results."]
        ]),
        "Use one final ORDER BY for the combined output. NULL values in the same positions count as matching for set comparisons."
      ],
      example("UNION · one row per customer", "Each row is a purchase. Which customers bought something at either store? List each customer once.",
        table("east", "customer_id", [
          [1],
          [1],
          [2]
        ]),
        table("west", "customer_id", [
          [2],
          [3]
        ]),
        sql(`SELECT customer_id FROM east
UNION
SELECT customer_id FROM west
ORDER BY customer_id;`),
        table("Keep one copy of each ID", "customer_id|east|west|Output copies", [
          [1,2,0,1],
          [2,1,1,1],
          [3,0,1,1]
        ]),
        table("Result · UNION", "customer_id", [
          [1],
          [2],
          [3]
        ]),
        "ID 1 repeats within east. ID 2 appears in both stores. UNION removes both kinds of duplicates because customer_id is the only selected column."
      ),
      example("UNION ALL · one row per purchase", "Using the same purchases, list the customer ID for every purchase at either store. Keep repeated IDs.",
        table("east", "customer_id", [
          [1],
          [1],
          [2]
        ]),
        table("west", "customer_id", [
          [2],
          [3]
        ]),
        sql(`SELECT customer_id FROM east
UNION ALL
SELECT customer_id FROM west
ORDER BY customer_id;`),
        table("Add the copies from both stores", "customer_id|east|west|Output copies", [
          [1,2,0,2],
          [2,1,1,2],
          [3,0,1,1]
        ]),
        table("Result · UNION ALL", "customer_id", [
          [1],
          [1],
          [2],
          [2],
          [3]
        ]),
        recap("Same purchases, different questions", "Operator|One row per|Customer IDs|Rows", [
          ["UNION","Customer","1, 2, 3",3],
          ["UNION ALL","Purchase","1, 1, 2, 2, 3",5]
        ])
      )
    ),
    lesson("sets", "INTERSECT vs EXCEPT", [103,104],
      "Compare shared and left-only rows, then use INTERSECT ALL and EXCEPT ALL to account for duplicates.",
      null,
      [
        "INTERSECT finds rows present on both sides. EXCEPT starts with the left side and removes matches from the right. Adding ALL changes how many copies survive.",
        table("One row at a time", "Operator|Rule", [
          ["INTERSECT","Keep one copy if the row appears on both sides."],
          ["INTERSECT ALL","Pair copies one to one. Keep one copy for each pair."],
          ["EXCEPT","Keep one copy only if the row appears on the left and never on the right."],
          ["EXCEPT ALL","Each right copy cancels one left copy. Keep any left copies that remain."]
        ]),
        "Both SELECTs need the same number of columns with compatible types. SQL compares the entire row by column position. For these comparisons, two NULLs in the same position count as equal."
      ],
      example("INTERSECT vs. INTERSECT ALL", "Two check-in lists can contain repeated IDs. Which IDs appear in both lists? How many check-ins can we pair?",
        table("red", "id", [
          [1],
          [1],
          [1],
          [2]
        ]),
        table("blue", "id", [
          [1],
          [1],
          [3]
        ]),
        sql(`SELECT id FROM red
INTERSECT
SELECT id FROM blue
ORDER BY id;`),
        table("Check whether each ID appears on both sides", "id|In red?|In blue?|Keep?", [
          [1,true,true,true],
          [2,true,false,false],
          [3,false,true,false]
        ]),
        { ...table("Result · INTERSECT", "id", [[1]]), result: true },
        "Only ID 1 appears on both lists. Add ALL to count every pair of matching check-ins.",
        sql(`SELECT id FROM red
INTERSECT ALL
SELECT id FROM blue
ORDER BY id;`),
        table("Pair copies · use the smaller count", "id|Red copies|Blue copies|Pairs", [
          [1,3,2,2],
          [2,1,0,0],
          [3,0,1,0]
        ]),
        table("Result · INTERSECT ALL", "id", [
          [1],
          [1]
        ]),
        "Each blue 1 pairs with a different red 1. The third red 1 has no partner."
      ),
      example("EXCEPT vs. EXCEPT ALL", "Using the same lists, which IDs appear only in red? Which red check-ins remain after pairing?",
        table("red", "id", [
          [1],
          [1],
          [1],
          [2]
        ]),
        table("blue", "id", [
          [1],
          [1],
          [3]
        ]),
        sql(`SELECT id FROM red
EXCEPT
SELECT id FROM blue
ORDER BY id;`),
        table("Check whether each ID appears only in red", "id|In red?|In blue?|Keep?", [
          [1,true,true,false],
          [2,true,false,true],
          [3,false,true,false]
        ]),
        { ...table("Result · EXCEPT", "id", [[2]]), result: true },
        "EXCEPT drops ID 1 entirely because it appears in blue. With ALL, each blue 1 removes just one red 1.",
        sql(`SELECT id FROM red
EXCEPT ALL
SELECT id FROM blue
ORDER BY id;`),
        table("Cancel matching copies · stop at zero", "id|Red copies|Blue copies|Red copies left", [
          [1,3,2,1],
          [2,1,0,1],
          [3,0,1,0]
        ]),
        table("Result · EXCEPT ALL", "id", [
          [1],
          [2]
        ]),
        "One red 1 and the unmatched red 2 remain. The extra blue 3 cannot create a red row.",
        "For each ID, m is its count in red and n is its count in blue. The last column shows the complete output sorted by ID.",
        recap("Six set operators on the same two lists", "Operator|Copies per ID|Sorted output", [
          ["UNION","1 if either count is positive, otherwise 0","1, 2, 3"],
          ["UNION ALL","m + n","1, 1, 1, 1, 1, 2, 3"],
          ["INTERSECT","1 if both counts are positive, otherwise 0","1"],
          ["INTERSECT ALL","The smaller of m and n","1, 1"],
          ["EXCEPT","1 if m > 0 and n = 0, otherwise 0","2"],
          ["EXCEPT ALL","m − n, with a minimum of 0","1, 2"]
        ])
      )
    ),
    lesson("group-max", "Group Extremes with Ties", [43],
      "Match each row to its group’s extreme value while preserving ties.",
      guide("Do you need the entire row for every tied maximum?",
        ["Compute MAX per group in a CTE.","Join back on both the group and its maximum."],
        "Joining on the maximum alone can bring in another group."),
      [
        "An aggregate returns an extreme value. To retrieve the rows that contain it, compute the extreme for each group and match it back to the original rows.",
        table("Returning every tied row", "Expression|Meaning", [
          ["GROUP BY group_key","Produce one summary per group in a CTE."],
          ["MAX(value) AS value","In a CTE named extremes, return the group key and the largest value. Keep the same column names as the source."],
          ["JOIN extremes USING (group_key, value)","Join the source to extremes on both columns. Every row tied for the maximum survives."]
        ]),
        "Use MIN for the smallest value. Matching only the value can mix groups. Ordinary equality cannot match a NULL extreme or a NULL group key."
      ],
      example("Everything on the last dispatch day", "Return every parcel shipped on the most recent known date for its depot.",
        table("parcels", "depot|id|day", [
          [1,1,"2025-04-01"],
          [1,2,"2025-04-02"],
          [1,3,"2025-04-02"],
          [2,4,"2025-04-01"],
          [3,5,null]
        ]),
        sql(`WITH latest AS (
  SELECT depot, MAX(day) AS last_day FROM parcels GROUP BY depot
)
SELECT p.depot, p.id, p.day
FROM parcels p JOIN latest l ON p.depot = l.depot AND p.day = l.last_day
ORDER BY p.depot, p.id;`),
        table("latest", "depot|last_day", [
          [1,"2025-04-02"],
          [2,"2025-04-01"],
          [3,null]
        ]),
        table("Match each parcel to its depot’s last known date", "depot|id|day|last_day|Match?", [
          [1,1,"2025-04-01","2025-04-02",false],
          [1,2,"2025-04-02","2025-04-02",true],
          [1,3,"2025-04-02","2025-04-02",true],
          [2,4,"2025-04-01","2025-04-01",true],
          [3,5,null,null,false]
        ]),
        table("Result", "depot|id|day", [
          [1,2,"2025-04-02"],
          [1,3,"2025-04-02"],
          [2,4,"2025-04-01"]
        ]),
        "Joining only on date would match parcel 1 to depot 2. Depot 3 has no known date, so its maximum is NULL and the equality cannot match.",
        recap("Join back to the right grain", "Key|What could go wrong", [
          ["Depot alone","Also keeps earlier days."],
          ["Day alone","A different depot might have the same day."],
          ["Depot and day","Keeps all parcels on that depot’s last day."]
        ])
      )
    ),
    lesson("division", "Match Every Requirement", [35],
      "Count distinct requirements met with HAVING, or use double NOT EXISTS to check for missing matches.",
      guide("Must each candidate cover every required item?",
        ["Join to the required list.","Count distinct matches per candidate.","Compare with the distinct required count in HAVING."],
        "An empty checklist needs special handling if everyone should qualify."),
      [
        "To qualify, a candidate must meet every requirement. Repeating one success cannot make up for a missing requirement.",
        table("Two ways to check coverage", "Method|Question to ask", [
          ["COUNT(DISTINCT ...) + HAVING","How many different requirements did this candidate meet? Compare that count with the number required."],
          ["Double NOT EXISTS","Is there any requirement this candidate missed? Keep the candidate only if there are none."]
        ]),
        "For the counting method, join to the required list before counting. Use DISTINCT on both sides so duplicate records and duplicate requirements count once. The examples use non-NULL codes."
      ],
      example("1. Count distinct checks with HAVING", "Which builds passed every mandatory check? Each pass belongs to a listed build.",
        table("builds", "id", [
          [1],
          [2],
          [3]
        ]),
        table("required", "code", [
          ["A"],
          ["B"]
        ]),
        table("passes", "build|code", [
          [1,"A"],
          [1,"A"],
          [2,"B"],
          [2,"A"],
          [2,"C"]
        ]),
        sql(`SELECT p.build AS id
FROM passes p
JOIN required r ON p.code = r.code
GROUP BY p.build
HAVING COUNT(DISTINCT p.code) = (
    SELECT COUNT(DISTINCT code)
    FROM required
)
ORDER BY p.build;`),
        table("After JOIN · mandatory passes only", "p.build|p.code|r.code", [
          [1,"A","A"],
          [1,"A","A"],
          [2,"B","B"],
          [2,"A","A"]
        ]),
        table("Required count", "Distinct codes|COUNT(DISTINCT code)", [
          ["A, B",2]
        ]),
        "The join removes C because it is optional. Both copies of A remain for build 1. Build 3 has no passes, so it has no group.",
        table("GROUP BY build · apply HAVING", "build|COUNT(*)|COUNT(DISTINCT p.code)|Equals 2?", [
          [1,2,1,false],
          [2,2,2,true]
        ]),
        table("Result", "id", [
          [2]
        ]),
        "COUNT(*) would incorrectly approve build 1 because it passed A twice. COUNT(DISTINCT p.code) counts A once, so build 1 still needs B."
      ),
      example("2. Find missing checks with double NOT EXISTS", "Which builds have no missing mandatory check? Use the same three builds.",
        table("builds", "id", [
          [1],
          [2],
          [3]
        ]),
        table("required", "code", [
          ["A"],
          ["B"]
        ]),
        table("passes", "build|code", [
          [1,"A"],
          [1,"A"],
          [2,"B"],
          [2,"A"],
          [2,"C"]
        ]),
        sql(`SELECT b.id
FROM builds b
WHERE NOT EXISTS (
    SELECT 1
    FROM required r
    WHERE NOT EXISTS (
        SELECT 1
        FROM passes p
        WHERE p.build = b.id AND p.code = r.code
    )
)
ORDER BY b.id;`),
        "Read from the inside out. The inner NOT EXISTS is true when a build has no pass for a particular required code.",
        table("Inner NOT EXISTS · find the gaps", "build|required.code|Matching passes|Missing?", [
          [1,"A",2,false],
          [1,"B",0,true],
          [2,"A",1,false],
          [2,"B",1,false],
          [3,"A",0,true],
          [3,"B",0,true]
        ]),
        "The outer NOT EXISTS keeps a build only if the inner test finds no missing codes.",
        table("Outer NOT EXISTS · keep builds with no gaps", "build|Missing codes|Keep?", [
          [1,"B",false],
          [2,"None",true],
          [3,"A, B",false]
        ]),
        table("Result", "id", [
          [2]
        ]),
        recap("Compare the two queries", "Required codes|JOIN + COUNT(DISTINCT ...)|Double NOT EXISTS", [
          ["A and B","Build 2","Build 2"],
          ["Empty list","No builds. The inner join produces no groups.","Builds 1, 2 and 3. No build can miss a required check."]
        ]),
        "If an empty checklist should qualify every build, start from builds and use double NOT EXISTS."
      )
    ),
    lesson("bidirectional", "Bidirectional Relationships", [1114],
      "Turn both ends of a transfer or connection into rows and aggregate by participant.",
      guide("Can the same person or account appear on either side of a row?",
        ["Project one row for each endpoint using the same column names.","Use UNION ALL to preserve repeated events.","Group by participant. Sum signed amounts or count distinct partners."],
        "UNION can silently remove two legitimate transfers with identical amounts. Deduplicate only when the question asks for unique relationships."),
      [
        table("Choose the unit to count", "Expression|Meaning", [
          ["-amount AS delta","For a sender, record money leaving the account."],
          ["amount AS delta","For a receiver, record money entering the account."],
          ["SUM(delta)","Combine both sides into one net change per account."],
          ["COUNT(DISTINCT partner)","For undirected connections, count each other person once across both directions."]
        ]),
        "For a network, project each pair twice with the endpoints swapped. Exclude self-links if a person cannot be their own partner."
      ],
      example("Net cash flow by account", "Every row is a separate settled transfer. Return inflows minus outflows for every account appearing on either side.",
        table("transfers", "sender|receiver|amount", [
          ["A","B",50],["A","B",50],["B","C",30],["C","A",10],["C","D",5]
        ]),
        sql(`WITH movements AS (
    SELECT sender AS account, -amount AS delta FROM transfers
    UNION ALL
    SELECT receiver AS account, amount AS delta FROM transfers
)
SELECT account, SUM(delta) AS net_flow
FROM movements
GROUP BY account
ORDER BY account;`),
        table("movements · both sides of all five transfers", "account|delta", [
          ["A",-50],["A",-50],["B",-30],["C",-10],["C",-5],
          ["B",50],["B",50],["C",30],["A",10],["D",5]
        ]),
        table("Group the signed amounts", "account|Calculation", [
          ["A","−50 − 50 + 10"],["B","−30 + 50 + 50"],["C","−10 − 5 + 30"],["D","+5"]
        ]),
        table("Result", "account|net_flow", [["A",-90],["B",70],["C",15],["D",5]]),
        "Both payments of 50 count. D appears only as a receiver. The four net changes sum to zero because every transfer has two equal and opposite entries."
      )
    )
  ]),
  chapter("windows", "Window Functions", "Rank rows, keep the latest version per key and calculate running totals, moving sums and averages.", [
    lesson("over", "ROW_NUMBER with OVER", [1104],
      "Use PARTITION BY to restart numbering and ORDER BY to set the sequence.",
      null,
      [
        "ROW_NUMBER() gives each row a position, starting at 1. Even when two rows tie, one gets the next number. The number belongs to this query’s ordering and can change when the ordering changes.",
        table("Build a row number", "Expression|Meaning", [
          ["ROW_NUMBER() OVER ()","Number all rows in one group. Without an ordering, any row could get 1."],
          ["ROW_NUMBER() OVER (ORDER BY sort_key, id)","Number the entire input in order. A unique id decides which tied row comes first."],
          ["ROW_NUMBER() OVER (PARTITION BY group_key ORDER BY sort_key, id)","Number each group separately. The first row in every group gets 1."]
        ]),
        "OVER defines the window for the function. PARTITION BY divides the rows into groups while keeping each row. ORDER BY inside OVER determines who gets each number. A final ORDER BY sorts the output after those numbers are assigned."
      ],
      example("One sequence or one per desk?", "Number all trades by minute, then number them separately for each desk. For equal minutes the smaller ID comes first. Display the result by ID.",
        table("trades", "id|desk|minute", [
          [1,"A",15],
          [2,"B",5],
          [3,"A",9],
          [4,"B",5]
        ]),
        sql(`SELECT id, desk, minute,
       ROW_NUMBER() OVER (ORDER BY minute, id) AS overall_pos,
       ROW_NUMBER() OVER (
           PARTITION BY desk ORDER BY minute, id
       ) AS desk_pos
FROM trades
ORDER BY id;`),
        table("Step 1 · All trades in window order", "minute|id|desk|overall_pos", [
          [5,2,"B",1],
          [5,4,"B",2],
          [9,3,"A",3],
          [15,1,"A",4]
        ]),
        table("Step 2 · Restart at each desk", "desk|minute|id|desk_pos", [
          ["A",9,3,1],
          ["A",15,1,2],
          ["B",5,2,1],
          ["B",5,4,2]
        ]),
        table("Result · Display by ID", "id|desk|minute|overall_pos|desk_pos", [
          [1,"A",15,4,2],
          [2,"B",5,1,1],
          [3,"A",9,3,1],
          [4,"B",5,2,2]
        ]),
        "Trade 1 appears first on screen but happened last. It keeps position 4 overall and position 2 on desk A. Trades 2 and 4 share a minute, so their IDs settle the order."
      )
    ),
    lesson("ranking", "ROW_NUMBER vs RANK vs DENSE_RANK", [1105],
      "Decide whether ties share a rank and whether the next rank skips positions.",
      null,
      [
        "First decide what you want to rank. For a high score leaderboard, a row is one player and a distinct value is one score. Each function starts at 1 within its partition.",
        table("Which number do you need?", "Expression|Meaning", [
          ["ROW_NUMBER() OVER (ORDER BY score DESC, id)","One position per player. The smaller unique ID goes first when scores tie."],
          ["RANK() OVER (ORDER BY score DESC)","One plus the number of players with higher scores. Ties share a rank and leave a gap."],
          ["DENSE_RANK() OVER (ORDER BY score DESC)","One plus the number of distinct higher scores. Ties share a rank without a gap."]
        ]),
        "Rows tie only if every expression in the window ORDER BY matches. Adding a unique ID to RANK or DENSE_RANK would split equal scores. Use the final ORDER BY to display tied players in a consistent order.",
        "To filter a rank, calculate it in a CTE and apply WHERE in the outer query."
      ],
      example("Three ranks on the same salaries", "How do ties affect each position within a department?",
        table("employees", "department_id|employee_id|salary", [
          [10,11,120],
          [10,12,120],
          [10,13,110],
          [10,14,110],
          [10,15,100],
          [10,16,90],
          [20,21,115],
          [20,22,105]
        ]),
        sql(`SELECT department_id, employee_id, salary,
       ROW_NUMBER() OVER (
           PARTITION BY department_id ORDER BY salary DESC, employee_id
       ) AS row_no,
       RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place,
       DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
FROM employees
ORDER BY department_id, salary DESC, employee_id;`),
        table("Count employees and salary levels above each salary", "department_id|salary|Employee IDs in order|Higher-paid employees|Higher pay bands", [
          [10,120,"11, 12",0,0],
          [10,110,"13, 14",2,1],
          [10,100,"15",4,2],
          [10,90,"16",5,3],
          [20,115,"21",0,0],
          [20,105,"22",1,1]
        ]),
        table("Result", "department_id|employee_id|salary|row_no|place|band", [
          [10,11,120,1,1,1],
          [10,12,120,2,1,1],
          [10,13,110,3,3,2],
          [10,14,110,4,3,2],
          [10,15,100,5,5,3],
          [10,16,90,6,6,4],
          [20,21,115,1,1,1],
          [20,22,105,2,2,2]
        ]),
        "Employee 13 is third in the ordering, so row_no is 3. Two employees earn more, so place is 1 + 2 = 3. They both earn 120, so only one distinct salary is higher and band is 1 + 1 = 2. Employee 14 shares both ranks but gets row_no 4."
      )
    ),
    lesson("window-basics", "Window Aggregates", [1051,1110,1043,87],
      "Compare full totals and averages with running SUM and AVG as each row arrives.",
      null,
      [
        "GROUP BY gives one result row per group. A window aggregate keeps each input row and adds a calculation beside it. The frame is the set of rows used for the current calculation.",
        table("Which rows contribute to SUM and AVG?", "Expression|Meaning", [
          ["SUM(x) OVER ()","All rows. Each row shows the same grand total."],
          ["AVG(x) OVER (PARTITION BY k)","All rows with the same key k. Each group has its own mean."],
          ["SUM(x) OVER (ORDER BY t)","From the start through all rows tied at the current t."],
          ["AVG(x) OVER (PARTITION BY k ORDER BY t)","The running mean within k, including all ties at the current t."],
          ["SUM(x) OVER (PARTITION BY k ORDER BY t, id ROWS UNBOUNDED PRECEDING)","Accumulate one row at a time. The unique id gives tied rows a fixed order."]
        ]),
        "You can use either SUM or AVG with each window above. Both ignore NULL inputs. AVG divides the sum by the number of non-NULL values. Both return NULL if no values are known.",
        "Without an explicit frame, omitting ORDER BY inside OVER uses the whole partition. Adding ORDER BY defaults to RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. Rows tied on all ordering keys share the same frame."
      ],
      example("Whole team and whole table", "Show each fee with the sum and average for its team and for all teams together.",
        table("fees", "id|team|amount", [
          [1,"A",10],
          [2,"B",8],
          [3,"A",20],
          [4,"B",12],
          [5,"A",30]
        ]),
        sql(`SELECT id, team, amount,
       SUM(amount) OVER (PARTITION BY team) AS team_sum,
       AVG(amount) OVER (PARTITION BY team) AS team_avg,
       SUM(amount) OVER () AS all_sum,
       AVG(amount) OVER () AS all_avg
FROM fees
ORDER BY id;`),
        table("Amounts in each window", "Window|Amounts|SUM|AVG", [
          ["Team A","10, 20, 30",60,20],
          ["Team B","8, 12",20,10],
          ["All","10, 8, 20, 12, 30",80,16]
        ]),
        table("Result", "id|team|amount|team_sum|team_avg|all_sum|all_avg", [
          [1,"A",10,60,20,80,16],
          [2,"B",8,20,10,80,16],
          [3,"A",20,60,20,80,16],
          [4,"B",12,20,10,80,16],
          [5,"A",30,60,20,80,16]
        ]),
        "The final ORDER BY id only sorts the output. Team A’s first fee already shows the full team total of 60."
      ),
      example("Running sum and average by team", "Use the same fees. IDs are unique and increase as fees arrive. What are each team’s total and mean so far?",
        table("fees", "id|team|amount", [
          [1,"A",10],
          [2,"B",8],
          [3,"A",20],
          [4,"B",12],
          [5,"A",30]
        ]),
        sql(`SELECT id, team, amount,
       SUM(amount) OVER (PARTITION BY team ORDER BY id) AS running_sum,
       AVG(amount) OVER (PARTITION BY team ORDER BY id) AS running_avg
FROM fees
ORDER BY id;`),
        table("Included fees in each team", "team|id|Amounts so far|SUM|AVG calculation", [
          ["A",1,"10",10,"10 / 1"],
          ["A",3,"10, 20",30,"30 / 2"],
          ["A",5,"10, 20, 30",60,"60 / 3"],
          ["B",2,"8",8,"8 / 1"],
          ["B",4,"8, 12",20,"20 / 2"]
        ]),
        table("Result", "id|team|amount|running_sum|running_avg", [
          [1,"A",10,10,10],
          [2,"B",8,8,8],
          [3,"A",20,30,15],
          [4,"B",12,20,10],
          [5,"A",30,60,20]
        ]),
        "At ID 3, team A has seen only 10 and 20. Its running average is 15. It reaches the full average of 20 at ID 5. Since IDs are unique, the default frame grows by one row at a time."
      )
    ),
    lesson("lag", "LAG vs LEAD", [1022,1053],
      "Read previous and next values within an ordered group.",
      null,
      [
        "LAG and LEAD read a value from another row in the same partition. ORDER BY inside OVER defines the sequence. The offset counts rows. The fallback is the value to return when an offset goes beyond the partition.",
        table("Reading neighboring rows", "Expression|Meaning", [
          ["LAG(value) OVER (ORDER BY sort_key)","Read the previous row’s value."],
          ["LEAD(value) OVER (ORDER BY sort_key)","Read the next row’s value."],
          ["LAG(value, offset, fallback) OVER (ORDER BY sort_key)","Look back by the given offset. Supply the fallback only if that row is absent."],
          ["LEAD(value, offset, fallback) OVER (ORDER BY sort_key)","Look forward by the given offset with the same fallback rule."]
        ]),
        "The offset defaults to 1 and the fallback to NULL. A present row with a NULL value still returns NULL. Add PARTITION BY before ORDER BY to restart for each entity.",
        input("series", "pos|x", [
          [1,10],
          [2,20],
          [3,50]
        ]),
        table("At position 2 · window ordered by pos", "Expression|Reads|Result", [
          ["LAG(x) OVER (ORDER BY pos)","Previous row",10],
          ["LEAD(x) OVER (ORDER BY pos)","Next row",50],
          ["LAG(x, 2) OVER (ORDER BY pos)","Two rows back",null],
          ["LEAD(x, 2, 0) OVER (ORDER BY pos)","Fallback if no such row",0]
        ]),
        "A missing month has no row. Check the adjacent date before reporting calendar growth.",
        "For “the next event after X,” calculate neighbors before filtering to X. Filtering first would show the next X instead of the next event."
      ],
      example("Neighbors in the same group", "Show the previous and next observed price. Sequence numbers can skip.",
        table("quotes", "sku|seq|price", [
          ["A",1,10],
          ["A",3,20],
          ["A",5,50],
          ["B",2,9]
        ]),
        sql(`SELECT sku, seq, LAG(price) OVER (PARTITION BY sku ORDER BY seq) AS before_price,
       LEAD(price) OVER (PARTITION BY sku ORDER BY seq) AS after_price
FROM quotes
ORDER BY sku, seq;`),
        table("Find neighboring rows within each SKU", "sku|seq|Previous seq|Next seq", [
          ["A",1,null,3],
          ["A",3,1,5],
          ["A",5,3,null],
          ["B",2,null,null]
        ]),
        table("Result", "sku|seq|before_price|after_price", [
          ["A",1,null,20],
          ["A",3,10,50],
          ["A",5,20,null],
          ["B",2,null,null]
        ])
      ),
      example("The next recorded state", "For each observation show what follows it, even if the next value is missing.",
        table("changes", "id|status", [
          [1,"new"],
          [2,null],
          [3,"closed"]
        ]),
        sql(`SELECT id, status, LEAD(status, 1, 'end') OVER (ORDER BY id) AS next_state
FROM changes ORDER BY id;`),
        table("A missing row and a missing value", "id|Next ID|Next row exists?|Use fallback?", [
          [1,2,true,false],
          [2,3,true,false],
          [3,null,false,true]
        ]),
        table("Result", "id|status|next_state", [
          [1,"new",null],
          [2,null,"closed"],
          [3,"closed","end"]
        ]),
        "The default argument applies only when there is no next row. Row 1 has a next row whose status is NULL. Filtering out missing statuses before computing LEAD would change its neighbor."
      )
    ),
    lesson("frames", "Window Frames", [1023,1111,117],
      "Compare the default RANGE with ROWS and calculate totals from either end of a partition.",
      null,
      [
        "A partition is the group. A frame is the part of that group used by SUM or AVG for the current row. Write the frame after the window ORDER BY.",
        table("When you omit the frame", "Expression|Included rows", [
          ["OVER (PARTITION BY k)","The entire partition. Each row shows the same aggregate."],
          ["OVER (PARTITION BY k ORDER BY t)","The start of the partition through the last row tied at the current t."],
          ["OVER (PARTITION BY k ORDER BY t RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)","The same ordered default written out in full."],
          ["OVER (PARTITION BY k ORDER BY t, id ROWS UNBOUNDED PRECEDING)","Through this individual row. Use a unique id to give ties a stable order."]
        ]),
        "The same defaults apply if you leave out PARTITION BY and treat all rows as one group. A final ORDER BY outside OVER has no effect on the frame.",
        table("Read the frame endpoints", "Boundary|Meaning", [
          ["UNBOUNDED PRECEDING","Start at the first row in the partition."],
          ["1 PRECEDING","With ROWS, move one row back in the window order."],
          ["CURRENT ROW","With ROWS, this row. With RANGE, a starting boundary includes the first tied row and an ending boundary includes the last tied row."],
          ["1 FOLLOWING","With ROWS, move one row ahead in the window order."],
          ["UNBOUNDED FOLLOWING","End at the last row in the partition."]
        ]),
        "ROWS measures positions. RANGE measures distance in the sort value, such as one calendar day. Rows are peers when all their window ordering keys match. PRECEDING and FOLLOWING follow the specified sort direction."
      ],
      example("Why do two rows get the same running total?", "Compare the default SUM and AVG by minute with a calculation that advances one payment at a time. Payments at the same minute arrive in ID order.",
        table("payments", "id|minute|amount", [
          [1,5,10],
          [2,8,20],
          [3,8,30],
          [4,9,40]
        ]),
        sql(`SELECT id, minute, amount,
       SUM(amount) OVER (ORDER BY minute) AS sum_default,
       AVG(amount) OVER (ORDER BY minute) AS avg_default,
       SUM(amount) OVER (
           ORDER BY minute, id ROWS UNBOUNDED PRECEDING
       ) AS sum_rows,
       AVG(amount) OVER (
           ORDER BY minute, id ROWS UNBOUNDED PRECEDING
       ) AS avg_rows
FROM payments
ORDER BY minute, id;`),
        table("Amounts included at each payment", "id|Default RANGE by minute|ROWS by minute and ID", [
          [1,"10","10"],
          [2,"10, 20, 30","10, 20"],
          [3,"10, 20, 30","10, 20, 30"],
          [4,"10, 20, 30, 40","10, 20, 30, 40"]
        ]),
        table("Result", "id|minute|amount|sum_default|avg_default|sum_rows|avg_rows", [
          [1,5,10,10,10,10,10],
          [2,8,20,60,20,30,15],
          [3,8,30,60,20,60,20],
          [4,9,40,100,25,100,25]
        ]),
        "At ID 2 the default already includes ID 3 because both have minute 8. That gives 60 / 3 = 20. The row-by-row version stops at ID 2 and gives 30 / 2 = 15.",
        "Two choices matter here. ROWS stops at a physical row, while id fixes the order within a minute. Adding the unique id to the default window would also remove all ties and give the same running values as ROWS."
      ),
      example("From the start, to the end, or both?", "For each account, show the amount through this entry, the amount from this entry onward and the full account total. Entry IDs increase in posting order.",
        table("entries", "account_id|id|amount", [
          [1,1,10],
          [1,2,20],
          [1,3,40],
          [2,4,5],
          [2,5,8]
        ]),
        sql(`SELECT account_id, id, amount,
       SUM(amount) OVER (
           PARTITION BY account_id ORDER BY id
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS so_far,
       SUM(amount) OVER (
           PARTITION BY account_id ORDER BY id
           ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING
       ) AS remaining,
       SUM(amount) OVER (
           PARTITION BY account_id ORDER BY id
           ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
       ) AS full_total
FROM entries
ORDER BY account_id, id;`),
        table("Amounts in each frame", "account_id|id|Start to current|Current to end|Start to end", [
          [1,1,"10","10 + 20 + 40","10 + 20 + 40"],
          [1,2,"10 + 20","20 + 40","10 + 20 + 40"],
          [1,3,"10 + 20 + 40","40","10 + 20 + 40"],
          [2,4,"5","5 + 8","5 + 8"],
          [2,5,"5 + 8","8","5 + 8"]
        ]),
        table("Result", "account_id|id|amount|so_far|remaining|full_total", [
          [1,1,10,10,70,70],
          [1,2,20,30,60,70],
          [1,3,40,70,40,70],
          [2,4,5,5,13,13],
          [2,5,8,13,8,13]
        ]),
        "At ID 2, both the first and second frames include the current 20. The third frame includes every row in this account exactly once. For that total you can also write SUM(amount) OVER (PARTITION BY account_id).",
        "ROWS UNBOUNDED PRECEDING is shorthand for ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW."
      ),
      example("Previous row or previous day?", "For each entry, compare the last two entries with all credits from yesterday and today in the same account.",
        table("credits_ledger", "account_id|entry_id|credit_day|credits", [
          [1,1,"2025-01-01",10],
          [1,2,"2025-01-04",20],
          [1,3,"2025-01-04",5],
          [2,4,"2025-01-04",12],
          [2,5,"2025-01-05",8]
        ]),
        sql(`SELECT account_id, entry_id,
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
        table("Entry IDs in each frame", "account_id|entry_id|ROWS|RANGE", [
          [1,1,"1","1"],
          [1,2,"1, 2","2, 3"],
          [1,3,"2, 3","2, 3"],
          [2,4,"4","4"],
          [2,5,"4, 5","4, 5"]
        ]),
        table("Result", "account_id|entry_id|by_row|by_day", [
          [1,1,10,10],
          [1,2,30,25],
          [1,3,25,25],
          [2,4,12,12],
          [2,5,20,20]
        ]),
        "At entry 2, ROWS reaches back to January 1. RANGE includes both January 4 entries for account 1, even though entry 3 sorts later by ID. Account 2 starts a separate frame."
      ),
      example("Add the current row and the next row", "For each entry, sum its credits and the credits of the next entry in the same account. Order entries by date, then by entry ID.",
        table("credits_ledger", "account_id|entry_id|credit_day|credits", [
          [1,1,"2025-01-01",10],
          [1,2,"2025-01-04",20],
          [1,3,"2025-01-04",5],
          [2,4,"2025-01-05",12],
          [2,5,"2025-01-07",8]
        ]),
        sql(`SELECT account_id, entry_id, credits,
       SUM(credits) OVER (
           PARTITION BY account_id
           ORDER BY credit_day, entry_id
           ROWS BETWEEN CURRENT ROW AND 1 FOLLOWING
       ) AS two_entry_total
FROM credits_ledger
ORDER BY account_id, credit_day, entry_id;`),
        table("Rows included before SUM", "account_id|entry_id|Entry IDs in frame|Calculation", [
          [1,1,"1, 2","10 + 20"],
          [1,2,"2, 3","20 + 5"],
          [1,3,"3","5"],
          [2,4,"4, 5","12 + 8"],
          [2,5,"5","8"]
        ]),
        "With ROWS, 1 FOLLOWING means the next row in the window order. Entry 1 reaches across a three-day gap to entry 2. Entries 2 and 3 share a date, so entry_id determines which comes first.",
        table("Result", "account_id|entry_id|credits|two_entry_total", [
          [1,1,10,30],
          [1,2,20,25],
          [1,3,5,5],
          [2,4,12,20],
          [2,5,8,8]
        ]),
        "The frame stops at the end of each account. Entry 3 contributes only 5 because entry 4 belongs to account 2. Entry 5 also stands alone."
      )
    ),
    lesson("top-n", "Top N per Group", [1058,28],
      "Choose a fixed row limit or include everyone tied at the cutoff.",
      guide("How many winners should each group return?",
        ["Choose a ranking rule for the requested ties.","Compute ranks per group in a CTE.","Filter the rank to at most N in the outer query."],
        "A unique ID in RANK changes which rows tie."),
      [
        table("Choose the cutoff", "Rule after ranking|Meaning", [
          ["ROW_NUMBER → row_no <= N","Keep at most N rows. Add a unique ordering key."],
          ["RANK → place <= N","Keep everyone tied at the last included position."],
          ["DENSE_RANK → band <= N","Keep the first N distinct values and all their ties."]
        ]),
        "Compute ranks in a CTE first. Apply the cutoff to the rank column in the outer WHERE."
      ],
      example("ROW_NUMBER for up to three employees", "Return the three highest-paid employees per department. If salary ties at the cutoff, prefer the smaller employee ID.",
        table("employees", "department_id|employee_id|salary", [
          [10,11,120],
          [10,12,120],
          [10,13,110],
          [10,14,110],
          [10,15,100],
          [10,16,90],
          [20,21,115],
          [20,22,105]
        ]),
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
        table("ranked · before WHERE row_no <= 3", "department_id|employee_id|salary|row_no|Keep?", [
          [10,11,120,1,true],
          [10,12,120,2,true],
          [10,13,110,3,true],
          [10,14,110,4,false],
          [10,15,100,5,false],
          [10,16,90,6,false],
          [20,21,115,1,true],
          [20,22,105,2,true]
        ]),
        table("Employees returned", "department_id|employee_id|salary", [
          [10,11,120],
          [10,12,120],
          [10,13,110],
          [20,21,115],
          [20,22,105]
        ]),
        "Employees 13 and 14 have the same salary. Employee 13 has the smaller ID and occupies the last available position."
      ),
      example("RANK for third place, including ties", "Return everyone whose competition rank is at most three in their department.",
        table("employees", "department_id|employee_id|salary", [
          [10,11,120],
          [10,12,120],
          [10,13,110],
          [10,14,110],
          [10,15,100],
          [10,16,90],
          [20,21,115],
          [20,22,105]
        ]),
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS place
    FROM employees
)
SELECT department_id, employee_id, salary, place
FROM ranked WHERE place <= 3
ORDER BY department_id, place, employee_id;`),
        table("ranked · before WHERE place <= 3", "department_id|employee_id|salary|place|Keep?", [
          [10,11,120,1,true],
          [10,12,120,1,true],
          [10,13,110,3,true],
          [10,14,110,3,true],
          [10,15,100,5,false],
          [10,16,90,6,false],
          [20,21,115,1,true],
          [20,22,105,2,true]
        ]),
        table("Competition ranks returned", "department_id|employee_id|salary|place", [
          [10,11,120,1],
          [10,12,120,1],
          [10,13,110,3],
          [10,14,110,3],
          [20,21,115,1],
          [20,22,105,2]
        ]),
        "Two people share first place in department 10, so second place is skipped. Both people at 110 share third place.",
        recap("Ranking rules", "Function|ORDER BY|Ties|Top 3 filter|Dept. 10 rows|Dept. 20 rows", [
          ["ROW_NUMBER()","salary DESC, employee_id","Give every row its own position","row_no <= 3",3,2],
          ["RANK()","salary DESC","Share a position and leave gaps","place <= 3",4,2],
          ["DENSE_RANK()","salary DESC","Share a position and advance by one for each distinct salary","band <= 3",5,2]
        ])
      )
    ),
    lesson("nth", "Nth Row vs Nth Distinct Value", [1106,23],
      "Distinguish the Nth distinct amount from the Nth ordered record.",
      guide("Is N counting rows or distinct values?",
        ["Use ROW_NUMBER for rows or DENSE_RANK for values.","Compute the position per group.","Keep exactly position N."],
        "A shorter group has no Nth row. Check whether the question expects NULL."),
      [
        table("Which Nth?", "Expression|Meaning", [
          ["DENSE_RANK()","Count distinct values. Keep all ties for the requested value."],
          ["ROW_NUMBER()","Count individual rows. Include a tie-breaker."],
          ["WHERE position = N","Filter the computed position in an outer query. Short groups disappear."]
        ])
      ],
      example("Third highest distinct salary", "Return every employee on the third highest pay band in each department.",
        table("employees", "department_id|employee_id|salary", [
          [10,11,120],
          [10,12,120],
          [10,13,110],
          [10,14,110],
          [10,15,100],
          [10,16,90],
          [20,21,115],
          [20,22,105]
        ]),
        sql(`WITH ranked AS (
    SELECT department_id, employee_id, salary,
           DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS band
    FROM employees
)
SELECT department_id, employee_id, salary, band
FROM ranked WHERE band = 3
ORDER BY department_id, band, employee_id;`),
        table("ranked · before filtering", "department_id|employee_id|salary|band|Keep?", [
          [10,11,120,1,true],
          [10,12,120,1,true],
          [10,13,110,2,true],
          [10,14,110,2,true],
          [10,15,100,3,true],
          [10,16,90,4,false],
          [20,21,115,1,true],
          [20,22,105,2,true]
        ]),
        table("Result", "department_id|employee_id|salary|band", [
          [10,15,100,3]
        ]),
        "Department 20 has only two distinct salaries."
      ),
      example("Third transaction per account", "Order transactions by time, breaking ties by the smaller transaction ID. Return the third transaction for each account that has one.",
        table("transactions", "account_id|txn_id|paid_at", [
          [7,12,"10:00"],
          [7,15,"11:00"],
          [7,19,"11:00"],
          [8,22,"09:30"],
          [8,23,"10:15"]
        ]),
        sql(`WITH ranked AS (
    SELECT account_id, txn_id, paid_at,
           ROW_NUMBER() OVER (
               PARTITION BY account_id ORDER BY paid_at, txn_id
           ) AS rn
    FROM transactions
)
SELECT account_id, txn_id, paid_at
FROM ranked
WHERE rn = 3
ORDER BY account_id;`),
        table("ranked", "account_id|txn_id|paid_at|rn", [
          [7,12,"10:00",1],
          [7,15,"11:00",2],
          [7,19,"11:00",3],
          [8,22,"09:30",1],
          [8,23,"10:15",2]
        ]),
        table("Result", "account_id|txn_id|paid_at", [
          [7,19,"11:00"]
        ]),
        "Account 8 has only two transactions. For the first transaction of each account, keep the same order and change the outer condition to rn = 1."
      )
    ),
    lesson("first-latest", "One Row per Key", [46,1109,1059],
      "Pick the first or latest row per group, or keep one valid version per business key.",
      guide("Which complete row should you keep for each key?",
        ["Define the key and exclude invalid rows.","Use ROW_NUMBER within each key. Sort by time, then by a unique ID to resolve ties.","Keep rn = 1 in the outer query."],
        "If you rank before filtering out invalid versions, an invalid row can take position 1 and hide an older valid row."),
      [
        table("One row per key", "Expression|What it does", [
          ["PARTITION BY group_key","Restart numbering for each account, customer or other key."],
          ["ORDER BY event_time ASC, row_id DESC","Earliest first. The larger ID wins a time tie."],
          ["ORDER BY event_time DESC, row_id DESC","Latest first. The larger ID still wins a time tie."],
          ["WHERE rn = 1","Keep one row per key after ROW_NUMBER assigns rn."]
        ]),
        "MIN and MAX give you a timestamp. Use ROW_NUMBER to keep the entire row. If you need all events tied at the latest time, use RANK ordered by time alone."
      ],
      example("Latest event per account", "Keep the most recent event for each account. For equal timestamps, prefer the higher event ID.",
        table("events", "account_id|event_id|event_at", [
          [7,12,"10:00"],
          [7,15,"11:00"],
          [7,19,"11:00"],
          [8,22,"09:30"],
          [8,23,"10:15"]
        ]),
        sql(`WITH ranked AS (
    SELECT account_id, event_id, event_at,
           ROW_NUMBER() OVER (
               PARTITION BY account_id ORDER BY event_at DESC, event_id DESC
           ) AS rn
    FROM events
)
SELECT account_id, event_id, event_at
FROM ranked
WHERE rn = 1
ORDER BY account_id;`),
        table("ranked", "account_id|event_id|event_at|rn", [
          [7,19,"11:00",1],
          [7,15,"11:00",2],
          [7,12,"10:00",3],
          [8,23,"10:15",1],
          [8,22,"09:30",2]
        ]),
        table("Result", "account_id|event_id|event_at", [
          [7,19,"11:00"],
          [8,23,"10:15"]
        ]),
        "Event 19 wins the tie at 11:00. For the earliest event with the same tie rule, change only event_at DESC to event_at ASC."
      ),
      example("Deduplicate contacts by email", "Keep the latest approved row for each email. Ignore case and surrounding spaces, skip blank or missing emails and prefer the higher row ID for ties.",
        table("contact_import", "row_id|email|ingested_at|status", [
          [12," A@example.com ","10:00","approved"],
          [19,"a@example.com","10:00","approved"],
          [24,"a@example.com","10:30","rejected"],
          [33,"b@example.com","11:00","approved"],
          [40,"  ","12:00","approved"],
          [41,null,"12:15","approved"]
        ]),
        sql(`WITH normalized AS (
    SELECT row_id, NULLIF(LOWER(TRIM(email)), '') AS email_key,
           ingested_at, status
    FROM contact_import
), ranked AS (
    SELECT row_id, email_key, ingested_at,
           ROW_NUMBER() OVER (
               PARTITION BY email_key ORDER BY ingested_at DESC, row_id DESC
           ) AS rn
    FROM normalized
    WHERE email_key IS NOT NULL AND status = 'approved'
)
SELECT row_id, email_key
FROM ranked
WHERE rn = 1
ORDER BY email_key;`),
        table("normalized", "row_id|email_key|ingested_at|status", [
          [12,"a@example.com","10:00","approved"],
          [19,"a@example.com","10:00","approved"],
          [24,"a@example.com","10:30","rejected"],
          [33,"b@example.com","11:00","approved"],
          [40,null,"12:00","approved"],
          [41,null,"12:15","approved"]
        ]),
        table("ranked · approved rows with an email", "row_id|email_key|ingested_at|rn", [
          [19,"a@example.com","10:00",1],
          [12,"a@example.com","10:00",2],
          [33,"b@example.com","11:00",1]
        ]),
        table("Result", "row_id|email_key", [
          [19,"a@example.com"],
          [33,"b@example.com"]
        ]),
        "Row 24 is newer but was rejected. Filtering it out before ranking lets row 19 win the tie with row 12. Rows 40 and 41 have no email key."
      )
    ),
    lesson("running-total", "Running Totals", [85,91],
      "Use SUM OVER to accumulate amounts and reset the total for each group.",
      guide("Should each row include all earlier amounts?",
        ["Define where the total restarts.","Order by time and a unique key.","Sum from the partition start through the current row."],
        "Tied times need a tie-breaker for a row-by-row balance."),
      [
        "A running total adds each new value to the total so far. Define a stable order and specify where accumulation starts and ends.",
        table("Building a running sum", "Expression|Meaning", [
          ["SUM(value) OVER (ORDER BY sort_key ROWS UNBOUNDED PRECEDING)","Sum known values from the first row through the current row. Use a unique sort order."],
          ["PARTITION BY group_key","Place this before ORDER BY inside OVER to restart the sum for each group."],
          ["ORDER BY sort_key, unique_id","Use a unique second key to order rows with equal sort values."]
        ]),
        table("Check the short and long forms", "Frame|Included rows", [
          ["ROWS UNBOUNDED PRECEDING","The partition start through the current row."],
          ["ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW","Exactly the same frame, written in full."],
          ["ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING","Prior rows only. The first row has no prior sum."]
        ]),
        "For a daily balance, aggregate to one row per day before computing the window. Include the year and month in the partition key to reset every calendar month."
      ],
      example("Month-to-date cash flow", "Show each entry and the net amount posted to that account so far this month.",
        table("ledger", "acct|day|id|amount", [
          [7,"2025-01-30",1,40],
          [7,"2025-01-31",2,20],
          [7,"2025-01-31",3,-5],
          [7,"2025-02-01",4,9],
          [8,"2025-02-01",5,12]
        ]),
        sql(`SELECT acct, day, id, amount,
       SUM(amount) OVER (
         PARTITION BY acct, DATE_TRUNC('month', day)
         ORDER BY day, id
         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS mtd
FROM ledger
ORDER BY acct, day, id;`),
        table("Frames restart at each new account or month", "id|entries in frame|calculation", [
          [1,"1","40"],
          [2,"1, 2","40 + 20"],
          [3,"1, 2, 3","40 + 20 − 5"],
          [4,"4","9"],
          [5,"5","12"]
        ]),
        table("Result", "acct|day|id|amount|mtd", [
          [7,"2025-01-30",1,40,40],
          [7,"2025-01-31",2,20,60],
          [7,"2025-01-31",3,-5,55],
          [7,"2025-02-01",4,9,9],
          [8,"2025-02-01",5,12,12]
        ]),
        "January 31 ends at 55. To show only that day, filter in an outer query after the window has included the opening 40."
      )
    ),
    lesson("moving-average", "Moving Aggregates", [26,1112,134],
      "Use SUM and AVG over the last few records or calendar days.",
      guide("Does the question ask for the last N observations or the last N calendar days?",
        ["Choose one row per observation or aggregate to one row per day.","Decide whether missing dates count as zero and whether partial windows are allowed.","Apply SUM and AVG over the same frame. Use PARTITION BY to restart for each entity."],
        "Three observations can span more than three days. Several receipts on one date can also give that day too much weight in an average."),
      [
        "A running total keeps the entire history so far. A moving total drops values as they leave the frame. AVG divides the frame’s sum by its count of known values. Both aggregates return NULL when the frame has no known values.",
        table("Three observations or three dates?", "Expression|Meaning", [
          ["SUM(value) OVER (ORDER BY id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)","Sum the latest three observations, including the current one. Assume IDs increase in arrival order."],
          ["AVG(value) OVER (ORDER BY day RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW)","Average readings from the current date and the two preceding dates. Missing dates contribute no rows."],
          ["COUNT(value) OVER (ORDER BY id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)","Count known observations in the frame. Require a count of three if partial windows must return NULL."]
        ]),
        "For either frame, switch between SUM and AVG without changing the included rows. For equal weight per day, aggregate by date first. To count missing days as zero, join to a calendar and fill the gaps before applying the window."
      ],
      example("Three readings or three days?", "For one sensor with one reading per observed day, compare the sums and averages over the last three observations and the last three calendar days. Use available data at the beginning.",
        table("readings", "day|value", [
          ["2025-04-01",10],
          ["2025-04-02",20],
          ["2025-04-05",30],
          ["2025-04-06",40]
        ]),
        sql(`SELECT day, value,
       SUM(value) OVER (
           ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS row_sum,
       AVG(value) OVER (
           ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS row_avg,
       SUM(value) OVER (
           ORDER BY day RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW
       ) AS day_sum,
       AVG(value) OVER (
           ORDER BY day RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW
       ) AS day_avg
FROM readings
ORDER BY day;`),
        table("Inputs to both SUM and AVG", "day|last 3 rows|last 3 dates", [
          ["Apr 1","10","10"],
          ["Apr 2","10, 20","10, 20"],
          ["Apr 5","10, 20, 30","30"],
          ["Apr 6","20, 30, 40","30, 40"]
        ]),
        table("Result", "day|value|row_sum|row_avg|day_sum|day_avg", [
          ["2025-04-01",10,10,10,10,10],
          ["2025-04-02",20,30,15,30,15],
          ["2025-04-05",30,60,20,30,30],
          ["2025-04-06",40,90,30,70,35]
        ]),
        "April 3 and 4 have no observations. A calendar range limits the dates included but does not create missing rows.",
        "To treat unobserved dates as zero, build a calendar first. For April 5 the three calendar dates are shown below.",
        recap("Calendar after LEFT JOIN", "day|reading|COALESCE(reading, 0)", [
          ["2025-04-03",null,0],
          ["2025-04-04",null,0],
          ["2025-04-05",30,30]
        ]),
        recap("AVG(reading) at April 5", "Window at April 5|Included values|Average", [
          ["ROWS BETWEEN 2 PRECEDING AND CURRENT ROW","10, 20, 30",20],
          ["RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW","30",30],
          ["AVG(COALESCE(reading, 0)) over a three-day calendar","0, 0, 30",10]
        ])
      ),
      example("Rolling revenue with missing dates", "The calendar lists each day once. Treat a day without receipts as zero revenue. Find the sum and average for the current day and up to two previous calendar days. Round the average to two decimals.",
        table("calendar", "day", [
          ["2025-03-01"],
          ["2025-03-02"],
          ["2025-03-03"],
          ["2025-03-04"]
        ]),
        table("receipts", "received_day|amount", [
          ["2025-03-01",10],
          ["2025-03-03",3],
          ["2025-03-03",4],
          ["2025-03-04",2]
        ]),
        sql(`WITH daily AS (
    SELECT received_day AS day, COUNT(*) AS receipts, SUM(amount) AS revenue
    FROM receipts
    GROUP BY received_day
)
SELECT c.day, COALESCE(s.receipts, 0) AS observed_receipts,
       COALESCE(s.revenue, 0) AS revenue,
       SUM(COALESCE(s.revenue, 0)) OVER (
           ORDER BY c.day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS sum_revenue,
       ROUND(AVG(COALESCE(s.revenue, 0)) OVER (
           ORDER BY c.day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ), 2) AS avg_revenue
FROM calendar c LEFT JOIN daily s ON s.day = c.day
ORDER BY c.day;`),
        table("daily", "day|receipts|revenue", [
          ["2025-03-01",1,10],
          ["2025-03-03",2,7],
          ["2025-03-04",1,2]
        ]),
        table("LEFT JOIN before filling missing dates", "day|receipts|revenue", [
          ["2025-03-01",1,10],
          ["2025-03-02",null,null],
          ["2025-03-03",2,7],
          ["2025-03-04",1,2]
        ]),
        table("After COALESCE · one row per calendar day", "day|receipts|revenue|rolling inputs", [
          ["2025-03-01",1,10,"10"],
          ["2025-03-02",0,0,"10 + 0"],
          ["2025-03-03",2,7,"10 + 0 + 7"],
          ["2025-03-04",1,2,"0 + 7 + 2"]
        ]),
        table("Result", "day|observed_receipts|revenue|sum_revenue|avg_revenue", [
          ["2025-03-01",1,10,10,10],
          ["2025-03-02",0,0,10,5],
          ["2025-03-03",2,7,17,5.67],
          ["2025-03-04",1,2,9,3]
        ]),
        "On March 3 the average is (10 + 0 + 7) / 3 = 5.67. Omitting March 2 would give (10 + 7) / 2 = 8.50. At the start of the calendar, average only the available days."
      )
    ),
    lesson("window-share", "Share of Total", [126],
      "Calculate a percentage of a group without joining a separate totals table.",
      guide("How much of its group total does each item contribute?",
        ["Sum at the item level.","Compute the group total with a window.","Divide the item amount by that total."],
        "Rounding the numerator first can change the final percentage."),
      [
        "A share divides one contribution by the total it belongs to. For grouped data, first compute one amount per group, then add those amounts across the wider partition.",
        table("Two levels of totals", "Expression|Meaning", [
          ["GROUP BY parent_key, child_key","Produce one row per child within each parent."],
          ["SUM(value) AS units","Compute each child’s contribution."],
          ["SUM(SUM(value)) OVER (PARTITION BY parent_key) AS total","The inner SUM produces child totals. The outer window SUM adds them for each parent."],
          ["100.0 * units / NULLIF(total, 0)","In an outer query, divide the two named outputs to obtain a percentage. A zero denominator yields NULL."]
        ]),
        "Leave ORDER BY out of OVER to use the whole partition. Use OVER () for one denominator shared by every output row."
      ],
      example("Share of units by product", "Show each product’s share of all units in its store. Keep stores with zero recorded units.",
        table("sales", "store|sku|qty", [
          [1,"A",2],
          [1,"A",1],
          [1,"B",7],
          [2,"C",0]
        ]),
        sql(`SELECT store, sku, SUM(qty) AS units,
       SUM(SUM(qty)) OVER (PARTITION BY store) AS store_units,
       ROUND(100.0 * SUM(qty) / NULLIF(SUM(SUM(qty)) OVER (PARTITION BY store), 0), 1) AS pct
FROM sales
GROUP BY store, sku
ORDER BY store, sku;`),
        table("After grouping, before the window", "store|sku|units", [
          [1,"A",3],
          [1,"B",7],
          [2,"C",0]
        ]),
        table("Result", "store|sku|units|store_units|pct", [
          [1,"A",3,10,30],
          [1,"B",7,10,70],
          [2,"C",0,0,null]
        ]),
        "The two A rows become 3 units before the window sees them. To show A alone with a 30% share, filter the finished result. A WHERE filter on A inside this query would give 100%."
      )
    ),
    lesson("cte", "Rank After Aggregation", [27,78],
      "Chain CTEs to sum sales per item, then rank the totals within each group.",
      guide("Are you ranking totals built from many rows?",
        ["Sum per group and candidate.","Rank the resulting candidates within each group.","Keep the requested positions."],
        "Ranking raw transactions rewards a single large transaction."),
      [
        "A CTE chain gives each stage of a query a name. Put the stages in dependency order so a later stage can read the columns returned by an earlier one. In the pattern below, each item has a unique ID called unique_id.",
        table("From grouped rows to ranked rows", "Expression|Meaning", [
          ["WITH totals AS (...)","Group by unique_id and name the aggregate total. Return both columns from the CTE called totals."],
          ["ranked AS (...)","After a comma, define a second query that reads FROM totals."],
          ["ROW_NUMBER() OVER (ORDER BY total DESC, unique_id) AS row_position","Inside ranked, assign a position using the total and a unique ID from the first stage."],
          ["SELECT * FROM ranked WHERE row_position <= cutoff","Filter the computed positions in the final query. The cutoff sets the maximum number of rows."]
        ]),
        "To select top rows separately for each group, add PARTITION BY before the window ORDER BY.",
        "A named result may be folded into the surrounding query or evaluated separately. Naming a step alone makes no speed guarantee."
      ],
      example("Rank workshops within each track", "Find the two workshops with the highest total revenue in each track. If totals tie, the lower workshop ID comes first.",
        "Each row records one ticket sale. Workshop IDs are local to a track, so workshop 7 in track 1 and workshop 7 in track 2 are different workshops.",
        table("sales", "track_id|workshop_id|revenue", [
          [1,7,50],
          [1,7,60],
          [1,8,55],
          [1,9,80],
          [2,7,30],
          [2,7,30],
          [2,8,75],
          [2,9,60]
        ]),
        sql(`WITH workshop_totals AS (
    SELECT track_id, workshop_id, SUM(revenue) AS total
    FROM sales
    GROUP BY track_id, workshop_id
), ranked AS (
    SELECT track_id, workshop_id, total,
           ROW_NUMBER() OVER (
               PARTITION BY track_id
               ORDER BY total DESC, workshop_id
           ) AS rn
    FROM workshop_totals
)
SELECT track_id, workshop_id, total
FROM ranked
WHERE rn <= 2
ORDER BY track_id, rn;`),
        table("Step 1 · workshop_totals", "track_id|workshop_id|total", [
          [1,7,110],
          [1,8,55],
          [1,9,80],
          [2,7,60],
          [2,8,75],
          [2,9,60]
        ]),
        "GROUP BY produces one row per (track_id, workshop_id). Workshop 7 earns 50 + 60 = 110 in track 1 and 30 + 30 = 60 in track 2. Grouping by workshop_id alone would merge them into 170.",
        table("Step 2 · ranked", "track_id|workshop_id|total|rn", [
          [1,7,110,1],
          [1,9,80,2],
          [1,8,55,3],
          [2,8,75,1],
          [2,7,60,2],
          [2,9,60,3]
        ]),
        "PARTITION BY keeps all six rows and restarts rn at 1 for each track. In track 2, workshops 7 and 9 both earn 60. The lower ID puts workshop 7 in second place.",
        table("Step 3 · Result after WHERE rn <= 2", "track_id|workshop_id|total", [
          [1,7,110],
          [1,9,80],
          [2,8,75],
          [2,7,60]
        ]),
        "Without PARTITION BY, the two highest totals overall would be 110 and 80. Both belong to track 1, so track 2 would disappear from the result.",
        recap("How the row count changes", "SQL stage|One row per|Rows", [
          ["FROM sales","Ticket sale",8],
          ["GROUP BY track_id, workshop_id","Workshop in a track",6],
          ["ROW_NUMBER() with PARTITION BY track_id","Workshop with a position in its track",6],
          ["WHERE rn <= 2","Selected workshop",4]
        ])
      )
    )
  ]),
  chapter("sequences", "Time Series", "Find streaks, split sessions, compare periods and count active users.", [
    lesson("streaks", "Date Streaks", [41,55],
      "Find consecutive days or weeks with ROW_NUMBER and the gaps and islands pattern.",
      guide("Which dates form uninterrupted runs?",
        ["Keep one row per entity and date.","Subtract the day position from the date.","Group by the entity and the resulting island key."],
        "Duplicate dates shift the row numbers and break the key."),
      [
        "An island is a run of consecutive periods. Keep one row per entity and period. In the table below, row_position stands for ROW_NUMBER() OVER (PARTITION BY entity_id ORDER BY period_start). You can use this expression directly in the subtraction.",
        table("A stable key for each run", "Expression|Meaning", [
          ["day - CAST(row_position AS INTEGER)","For daily streaks, subtract the position in days from each date."],
          ["week_start - 7 * CAST(row_position AS INTEGER)","For weekly streaks, use the Monday of each week and subtract seven days per position."],
          ["12 * year_number + month_number - row_position","For monthly streaks, convert each year and month to a continuous month number before subtracting."]
        ]),
        "Within a run, both the period number and position increase by one. Their difference stays constant until a gap. Group by entity and that difference to count each streak.",
        "Use CAST(DATE_TRUNC('week', day) AS DATE) for the start of a week. Use EXTRACT to get the year and month fields.",
        "For a streak with a separate eligibility rule, qualify people against their full history. Filtering to eligible events before numbering can remove days from a streak."
      ],
      example("Find consecutive visits for each member", "Return the start date, end date and number of days in each member’s streak. Count multiple visits on the same day once. A single visit day also counts as a streak.",
        table("visits", "member_id|visited_day", [
          [1,"2025-06-01"],
          [1,"2025-06-01"],
          [1,"2025-06-02"],
          [1,"2025-06-04"],
          [1,"2025-06-05"],
          [2,"2025-06-02"],
          [2,"2025-06-03"],
          [2,"2025-06-04"],
          [2,"2025-06-06"]
        ]),
        sql(`WITH days AS (
    SELECT DISTINCT member_id, visited_day FROM visits
), numbered AS (
    SELECT member_id, visited_day,
           visited_day - CAST(ROW_NUMBER() OVER (
               PARTITION BY member_id ORDER BY visited_day
           ) AS INTEGER) AS island
    FROM days
)
SELECT member_id, MIN(visited_day) AS start_day, MAX(visited_day) AS end_day,
       COUNT(*) AS days
FROM numbered
GROUP BY member_id, island
ORDER BY member_id, start_day;`),
        table("Step 1 · days", "member_id|visited_day", [
          [1,"2025-06-01"],
          [1,"2025-06-02"],
          [1,"2025-06-04"],
          [1,"2025-06-05"],
          [2,"2025-06-02"],
          [2,"2025-06-03"],
          [2,"2025-06-04"],
          [2,"2025-06-06"]
        ]),
        "DISTINCT removes the second June 1 visit for member 1. Both June 2 visits stay because they belong to different members.",
        table("Step 2 · Inside the island calculation", "member_id|visited_day|ROW_NUMBER()|Subtract days", [
          [1,"2025-06-01",1,"Jun 1 − 1 = May 31"],
          [1,"2025-06-02",2,"Jun 2 − 2 = May 31"],
          [1,"2025-06-04",3,"Jun 4 − 3 = Jun 1"],
          [1,"2025-06-05",4,"Jun 5 − 4 = Jun 1"],
          [2,"2025-06-02",1,"Jun 2 − 1 = Jun 1"],
          [2,"2025-06-03",2,"Jun 3 − 2 = Jun 1"],
          [2,"2025-06-04",3,"Jun 4 − 3 = Jun 1"],
          [2,"2025-06-06",4,"Jun 6 − 4 = Jun 2"]
        ]),
        "PARTITION BY member_id restarts the numbering for each member. On June 2, member 1 gets row number 2 and member 2 gets row number 1. The query casts each row number to an integer with CAST and subtracts that many days from visited_day.",
        table("Step 3 · Output of numbered", "member_id|visited_day|island", [
          [1,"2025-06-01","2025-05-31"],
          [1,"2025-06-02","2025-05-31"],
          [1,"2025-06-04","2025-06-01"],
          [1,"2025-06-05","2025-06-01"],
          [2,"2025-06-02","2025-06-01"],
          [2,"2025-06-03","2025-06-01"],
          [2,"2025-06-04","2025-06-01"],
          [2,"2025-06-06","2025-06-02"]
        ]),
        "The numbered CTE returns the difference as island. Member 1 skips June 3, so the date advances two days while the row number advances by one. The key changes from May 31 to June 1. MIN(visited_day) gives the actual start of each streak.",
        table("Step 4 · Result by member and island", "member_id|start_day|end_day|days", [
          [1,"2025-06-01","2025-06-02",2],
          [1,"2025-06-04","2025-06-05",2],
          [2,"2025-06-02","2025-06-04",3],
          [2,"2025-06-06","2025-06-06",1]
        ]),
        "GROUP BY member_id, island keeps the streaks separate. Both members have an island key of June 1. Grouping by island alone would combine member 1’s two days and member 2’s three days into a single count of 5."
      )
    ),
    lesson("longest-streak", "Longest Streak", [1107],
      "Select the longest run per entity and resolve tied lengths.",
      guide("Which run wins for each entity?",
        ["Construct islands from distinct dates.","Measure each run with COUNT and MIN.","Rank by length descending and start ascending."],
        "Filtering to the global maximum drops shorter winners in other groups."),
      [
        table("Choose one streak", "Expression|Meaning", [
          ["GROUP BY member_id, island","Reduce each run to its start, end and length."],
          ["ORDER BY days DESC, start_day","Prefer longer runs, then the earliest starting run."]
        ])
      ],
      example("Pick a winning streak", "Find each member’s longest run. Keep the earliest run when lengths tie.",
        table("visits", "member_id|visited_day", [
          [1,"2025-06-01"],
          [1,"2025-06-01"],
          [1,"2025-06-02"],
          [1,"2025-06-04"],
          [1,"2025-06-05"],
          [2,"2025-06-02"],
          [2,"2025-06-03"],
          [2,"2025-06-04"],
          [2,"2025-06-06"]
        ]),
        sql(`WITH days AS (
    SELECT DISTINCT member_id, visited_day FROM visits
), numbered AS (
    SELECT member_id, visited_day,
           visited_day - CAST(ROW_NUMBER() OVER (
               PARTITION BY member_id ORDER BY visited_day
           ) AS INTEGER) AS island
    FROM days
), runs AS (
    SELECT member_id, MIN(visited_day) AS start_day,
           MAX(visited_day) AS end_day, COUNT(*) AS days
    FROM numbered GROUP BY member_id, island
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (
        PARTITION BY member_id ORDER BY days DESC, start_day
    ) AS rn FROM runs
)
SELECT member_id, start_day, end_day, days
FROM ranked WHERE rn = 1 ORDER BY member_id;`),
        table("days · one row per member and date", "member_id|visited_day", [
          [1,"2025-06-01"],
          [1,"2025-06-02"],
          [1,"2025-06-04"],
          [1,"2025-06-05"],
          [2,"2025-06-02"],
          [2,"2025-06-03"],
          [2,"2025-06-04"],
          [2,"2025-06-06"]
        ]),
        table("Subtract each row number from its date", "member_id|visited_day|ROW_NUMBER()|Subtract days", [
          [1,"2025-06-01",1,"Jun 1 − 1 = May 31"],
          [1,"2025-06-02",2,"Jun 2 − 2 = May 31"],
          [1,"2025-06-04",3,"Jun 4 − 3 = Jun 1"],
          [1,"2025-06-05",4,"Jun 5 − 4 = Jun 1"],
          [2,"2025-06-02",1,"Jun 2 − 1 = Jun 1"],
          [2,"2025-06-03",2,"Jun 3 − 2 = Jun 1"],
          [2,"2025-06-04",3,"Jun 4 − 3 = Jun 1"],
          [2,"2025-06-06",4,"Jun 6 − 4 = Jun 2"]
        ]),
        table("numbered · one key per streak", "member_id|visited_day|island", [
          [1,"2025-06-01","2025-05-31"],
          [1,"2025-06-02","2025-05-31"],
          [1,"2025-06-04","2025-06-01"],
          [1,"2025-06-05","2025-06-01"],
          [2,"2025-06-02","2025-06-01"],
          [2,"2025-06-03","2025-06-01"],
          [2,"2025-06-04","2025-06-01"],
          [2,"2025-06-06","2025-06-02"]
        ]),
        table("runs", "member_id|start_day|end_day|days", [
          [1,"2025-06-01","2025-06-02",2],
          [1,"2025-06-04","2025-06-05",2],
          [2,"2025-06-02","2025-06-04",3],
          [2,"2025-06-06","2025-06-06",1]
        ]),
        table("ranked", "member_id|start_day|end_day|days|rn", [
          [1,"2025-06-01","2025-06-02",2,1],
          [1,"2025-06-04","2025-06-05",2,2],
          [2,"2025-06-02","2025-06-04",3,1],
          [2,"2025-06-06","2025-06-06",1,2]
        ]),
        table("Result", "member_id|start_day|end_day|days", [
          [1,"2025-06-01","2025-06-02",2],
          [2,"2025-06-02","2025-06-04",3]
        ])
      )
    ),
    lesson("sessions", "Sessionization", [116],
      "Use LAG to detect a time gap and a running SUM to number sessions.",
      guide("When does inactivity start a new session?",
        ["Read the previous timestamp with LAG.","Flag each first event or excessive gap.","Cumulatively sum the flags per user."],
        "Check whether a gap exactly at the threshold starts a session."),
      [
        "A session is a sequence of events separated by gaps within a chosen time limit. Work per user, ordering by event time and a unique event ID. Use the same order in both windows.",
        table("Build a session number in stages", "Expression|Meaning", [
          ["LAG(event_at) OVER (PARTITION BY user_id ORDER BY event_at, event_id) AS prev_at","Read the preceding event time. The first event has no predecessor."],
          ["CASE WHEN prev_at IS NULL OR event_at - prev_at > gap_limit THEN 1 ELSE 0 END AS starts_session","In the next query, flag the first event and gaps longer than the allowed interval."],
          ["SUM(starts_session) OVER (PARTITION BY user_id ORDER BY event_at, event_id ROWS UNBOUNDED PRECEDING)","Add the flags so that each new session advances the session number by one."]
        ]),
        "Choose > if an exact threshold gap stays in the session. Choose >= if it starts a new one."
      ],
      example("Number sessions for two users", "For each user, start session 1 at their first event. Start a new session only when more than 30 minutes have passed since that user’s previous event.",
        table("events", "user_id|event_id|event_at", [
          [7,1,"2025-06-01 09:00:00"],
          [7,2,"2025-06-01 09:30:00"],
          [8,5,"2025-06-01 09:45:00"],
          [7,3,"2025-06-01 10:01:00"],
          [7,4,"2025-06-01 10:01:00"],
          [8,6,"2025-06-01 10:10:00"],
          [8,7,"2025-06-01 10:25:00"]
        ]),
        "The input is shown in time order. Follow user 7’s gap from 09:30 to 10:01. Does user 8’s event at 09:45 interrupt it?",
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
        "All events occur on June 1. The tables below show times as hours and minutes, ordered by user_id, event_at and event_id.",
        table("Step 1 · previous", "user_id|event_id|event_at|prev_at", [
          [7,1,"09:00",null],
          [7,2,"09:30","09:00"],
          [7,3,"10:01","09:30"],
          [7,4,"10:01","10:01"],
          [8,5,"09:45",null],
          [8,6,"10:10","09:45"],
          [8,7,"10:25","10:10"]
        ]),
        "PARTITION BY user_id makes LAG look back within the same user. Event 3 follows event 2, so the gap is 31 minutes. Without the partition, LAG would pick user 8’s 09:45 event and give a gap of just 16 minutes.",
        table("Step 2 · boundaries with the gap shown in minutes", "user_id|event_id|event_at|prev_at|Gap (min)|starts_session", [
          [7,1,"09:00",null,null,1],
          [7,2,"09:30","09:00",30,0],
          [7,3,"10:01","09:30",31,1],
          [7,4,"10:01","10:01",0,0],
          [8,5,"09:45",null,null,1],
          [8,6,"10:10","09:45",25,0],
          [8,7,"10:25","10:10",15,0]
        ]),
        "Each user’s first event gets 1. Exactly 30 minutes keeps event 2 in the same session. The 31-minute gap starts a new session at event 3. The event_id tie-breaker puts event 4 next, with a gap of zero.",
        table("Step 3 · Running SUM within each user", "user_id|event_id|starts_session|Running sum|session_no", [
          [7,1,1,"1",1],
          [7,2,0,"1 + 0",1],
          [7,3,1,"1 + 0 + 1",2],
          [7,4,0,"1 + 0 + 1 + 0",2],
          [8,5,1,"1",1],
          [8,6,0,"1 + 0",1],
          [8,7,0,"1 + 0 + 0",1]
        ]),
        "The second PARTITION BY user_id gives each user a separate running total. At 10:10, user 8 is still in session 1 even though user 7 has already started session 2.",
        table("Result", "user_id|event_id|session_no", [
          [7,1,1],
          [7,2,1],
          [7,3,2],
          [7,4,2],
          [8,5,1],
          [8,6,1],
          [8,7,1]
        ]),
        "To summarize each session, group by both user_id and session_no. Grouping by session_no alone would combine the two users’ first sessions."
      )
    ),
    lesson("next-event", "Immediate Next Event", [62],
      "Check exactly what happens one event after a trigger.",
      guide("Must the next event be immediate?",
        ["Order the full stream within each user.","Read the next type with LEAD.","Filter the trigger and its neighbor together."],
        "Filtering out other events first invents adjacent pairs."),
      [
        table("Sequence check", "Expression|Meaning", [
          ["LEAD(kind) OVER (...)","Read the next event for the same user, including unrelated events."],
          ["WHERE kind = ... AND next_kind = ...","Apply both conditions after calculating the neighbor."]
        ])
      ],
      example("View immediately followed by purchase", "Which users purchased on the very next event after a view?",
        table("events", "uid|seq|kind", [
          [1,1,"view"],
          [1,2,"buy"],
          [2,1,"view"],
          [2,2,"help"],
          [2,3,"buy"]
        ]),
        sql(`WITH steps AS (
    SELECT uid, seq, kind,
           LEAD(kind) OVER (PARTITION BY uid ORDER BY seq) AS next_kind
    FROM events
)
SELECT DISTINCT uid FROM steps
WHERE kind = 'view' AND next_kind = 'buy'
ORDER BY uid;`),
        table("steps", "uid|seq|kind|next_kind", [
          [1,1,"view","buy"],
          [1,2,"buy",null],
          [2,1,"view","help"],
          [2,2,"help","buy"],
          [2,3,"buy",null]
        ]),
        table("Result", "uid", [
          [1]
        ])
      )
    ),
    lesson("growth", "MoM vs YoY Growth", [50,88],
      "Match the exact comparison period even when a series skips months.",
      guide("Is the baseline a specific prior calendar period?",
        ["Choose one row per entity and period.","Match the exact prior period.","Divide the change by the prior value."],
        "LAG can jump across a missing month."),
      [
        "Month-over-month (MoM) compares a month with the prior month. Year-over-year (YoY) compares it with the same month a year earlier. Use a month start as the key for each period.",
        table("Matching a baseline", "Expression|Meaning", [
          ["month_start - INTERVAL '1 month'","Find the exact prior month for MoM."],
          ["month_start - INTERVAL '1 year'","Find the same month last year for YoY."],
          ["100.0 * (current_value - prior_value) / NULLIF(prior_value, 0)","Divide the change by the baseline. A missing or zero baseline gives NULL."]
        ]),
        "Use a LEFT JOIN on the entity and exact period to preserve rows with no baseline. LAG can skip an absent month.",
        table("Percentage change", "Current|Previous|100.0 * (current - previous) / NULLIF(previous, 0)", [
          [120,100,20],
          [120,0,null],
          [120,null,null]
        ]),
        input("Reporting month", "month_start", [
          ["2025-04-01"]
        ]),
        table("Previous month and previous year", "Desired period|Expression|Result", [
          ["March 2025","month_start - INTERVAL '1 month'","2025-03-01 00:00"],
          ["April 2024","month_start - INTERVAL '1 year'","2024-04-01 00:00"]
        ])
      ],
      example("Monthly and annual growth with missing months", "Report both comparison values and percentage growth for April 2025 at each shop.",
        table("monthly", "shop|month|amount", [
          [1,"2024-04-01",80],
          [1,"2025-02-01",60],
          [1,"2025-04-01",100],
          [2,"2025-03-01",0],
          [2,"2025-04-01",40]
        ]),
        sql(`SELECT c.shop, m.amount AS prev_month, y.amount AS prev_year,
       100.0 * (c.amount - m.amount) / NULLIF(m.amount, 0) AS mom_pct,
       100.0 * (c.amount - y.amount) / NULLIF(y.amount, 0) AS yoy_pct
FROM monthly c
LEFT JOIN monthly m ON m.shop = c.shop AND m.month = c.month - INTERVAL '1 month'
LEFT JOIN monthly y ON y.shop = c.shop AND y.month = c.month - INTERVAL '1 year'
WHERE c.month = DATE '2025-04-01' ORDER BY c.shop;`),
        table("April 2025 after both period joins", "shop|c.amount|March 2025|April 2024|MoM denominator|YoY denominator", [
          [1,100,null,80,null,80],
          [2,40,0,null,null,null]
        ]),
        table("Result", "shop|prev_month|prev_year|mom_pct|yoy_pct", [
          [1,null,80,null,25],
          [2,0,null,null,null]
        ]),
        "February cannot stand in for March. Shop 1 still has a valid annual comparison of 20 / 80 = 25%. Shop 2 grew by 40 units from zero, with no defined percentage."
      ),
      example("Compare March to February and April to March", "Compute growth only when the immediately preceding calendar month exists.",
        table("monthly_revenue", "store_id|month_start|revenue", [
          [1,"2025-01-01",80],
          [1,"2025-03-01",100],
          [1,"2025-04-01",110],
          [2,"2025-02-01",50],
          [2,"2025-03-01",40]
        ]),
        sql(`WITH adjacent AS (
    SELECT store_id, month_start, revenue,
           LAG(month_start) OVER (PARTITION BY store_id ORDER BY month_start) AS prev_month,
           LAG(revenue) OVER (PARTITION BY store_id ORDER BY month_start) AS prev_revenue
    FROM monthly_revenue
)
SELECT store_id, month_start,
       CASE WHEN prev_month = month_start - INTERVAL '1 month'
            THEN CAST((revenue - prev_revenue) AS NUMERIC) / NULLIF(prev_revenue, 0)
       END AS growth
FROM adjacent
ORDER BY store_id, month_start;`),
        table("adjacent", "store_id|month_start|revenue|prev_month|prev_revenue", [
          [1,"2025-01-01",80,null,null],
          [1,"2025-03-01",100,"2025-01-01",80],
          [1,"2025-04-01",110,"2025-03-01",100],
          [2,"2025-02-01",50,null,null],
          [2,"2025-03-01",40,"2025-02-01",50]
        ]),
        table("Result", "store_id|month_start|growth", [
          [1,"2025-01-01",null],
          [1,"2025-03-01",null],
          [1,"2025-04-01",0.1],
          [2,"2025-02-01",null],
          [2,"2025-03-01",-0.2]
        ]),
        "Store 1 has no February row. Its March growth is NULL even though LAG finds January. Store 2 has both months, so its March growth is (40 − 50) / 50 = −0.20."
      )
    ),
    lesson("active", "Rolling Active Users", [130],
      "Count each person once across overlapping days without adding daily unique counts.",
      guide("How many distinct users appeared in each rolling period?",
        ["Start from the reporting dates.","Match events inside each lookback interval.","Count distinct users per report date."],
        "Adding daily counts double counts returning users."),
      [
        "An active user has at least one qualifying event in the reporting window. Count the user once per window, even across several active days. The comparisons below use dates.",
        table("Counting activity per reporting day", "Expression|Meaning", [
          ["activity_day = report_day","Include only the reporting day for a daily count."],
          ["activity_day BETWEEN report_day - 6 AND report_day","Include seven calendar dates, ending on the reporting day."],
          ["COUNT(DISTINCT user_id)","After matching events to each reporting day, count different known users in its window."]
        ]),
        "Use a calendar as the left input to keep dates with no activity. Adding daily distinct counts can count returning users more than once.",
        input("Reporting window", "start_day|end_day", [
          ["May 4","May 10"]
        ]),
        table("Daily and weekly inclusion", "Date|Daily count|Weekly count", [
          ["May 3","Excluded","Excluded"],
          ["May 4","Excluded","Included"],
          ["May 10","Included","Included"]
        ])
      ],
      example("Daily vs. two-day active users", "For each date in calendar, count distinct users who visited that day (DAU) and distinct users who visited that day or the day before. Show zero when nobody visited.",
        table("calendar", "day", [
          ["2025-05-01"],
          ["2025-05-02"],
          ["2025-05-03"],
          ["2025-05-04"],
          ["2025-05-05"],
          ["2025-05-06"]
        ]),
        table("visits", "uid|visited", [
          ["Alice","2025-05-01"],
          ["Bob","2025-05-01"],
          ["Alice","2025-05-02"],
          ["Alice","2025-05-02"],
          ["Chloe","2025-05-02"],
          ["Bob","2025-05-03"],
          ["Dan","2025-05-03"],
          ["Chloe","2025-05-06"]
        ]),
        sql(`WITH daily AS (
    SELECT DISTINCT
        uid,
        visited
    FROM visits
)

SELECT
    c.day,
    COUNT(DISTINCT CASE
        WHEN d.visited = c.day THEN d.uid
    END) AS dau,
    COUNT(DISTINCT d.uid) AS two_day_users
FROM calendar AS c
LEFT JOIN daily AS d
    ON d.visited BETWEEN c.day - 1 AND c.day
GROUP BY c.day
ORDER BY c.day;`),
        "Alice visited twice on May 2. SELECT DISTINCT keeps one row for that date and a separate row for her May 1 visit.",
        table("daily · one row per user per day", "uid|visited", [
          ["Alice","2025-05-01"],
          ["Bob","2025-05-01"],
          ["Alice","2025-05-02"],
          ["Chloe","2025-05-02"],
          ["Bob","2025-05-03"],
          ["Dan","2025-05-03"],
          ["Chloe","2025-05-06"]
        ]),
        "For each report day, the join brings in yesterday’s and today’s visits. The CASE expression returns a name only for today’s visits. Count distinct names in the last column for DAU and in d.uid for the two-day total. Both counts ignore NULL.",
        table("Window join before counting", "c.day|d.visited|d.uid|CASE result for DAU", [
          ["2025-05-01","2025-05-01","Alice","Alice"],
          ["2025-05-01","2025-05-01","Bob","Bob"],
          ["2025-05-02","2025-05-01","Alice",null],
          ["2025-05-02","2025-05-01","Bob",null],
          ["2025-05-02","2025-05-02","Alice","Alice"],
          ["2025-05-02","2025-05-02","Chloe","Chloe"],
          ["2025-05-03","2025-05-02","Alice",null],
          ["2025-05-03","2025-05-02","Chloe",null],
          ["2025-05-03","2025-05-03","Bob","Bob"],
          ["2025-05-03","2025-05-03","Dan","Dan"],
          ["2025-05-04","2025-05-03","Bob",null],
          ["2025-05-04","2025-05-03","Dan",null],
          ["2025-05-05",null,null,null],
          ["2025-05-06","2025-05-06","Chloe","Chloe"]
        ]),
        "On May 2, the join produces four rows but Alice appears twice. Only three distinct users visited across the two days. On May 3, the four rows belong to four different users.",
        table("Result", "day|dau|two_day_users", [
          ["2025-05-01",2,2],
          ["2025-05-02",2,3],
          ["2025-05-03",2,4],
          ["2025-05-04",0,2],
          ["2025-05-05",0,0],
          ["2025-05-06",1,1]
        ]),
        "Nobody visited on May 4 or May 5. On May 4, Bob and Dan still count because they visited on May 3. On May 5, those visits fall outside the window. The LEFT JOIN keeps the calendar date, so both counts are zero.",
        recap("Who counts on each report day?", "Day|Visited today|DAU|Visited today or yesterday|Two-day count", [
          ["May 1","Alice, Bob",2,"Alice, Bob",2],
          ["May 2","Alice, Chloe",2,"Alice, Bob, Chloe",3],
          ["May 3","Bob, Dan",2,"Alice, Bob, Chloe, Dan",4],
          ["May 4","None",0,"Bob, Dan",2],
          ["May 5","None",0,"None",0],
          ["May 6","Chloe",1,"Chloe",1]
        ])
      )
    ),
    lesson("fill", "Forward Fill", [30],
      "Use COUNT and MAX to carry the last known value across missing rows.",
      guide("Which earlier value still applies to each row?",
        ["Count known values cumulatively per entity.","Within each resulting group, spread the known value with MAX."],
        "A running maximum cannot carry a later decrease forward."),
      [
        "Forward fill carries the most recent non-NULL value into later gaps. Work separately for each entity in a stable sequence. Keep leading gaps NULL until a known value appears.",
        table("Create a group at each known value", "Expression|Meaning", [
          ["COUNT(value) OVER (PARTITION BY entity_id ORDER BY seq ROWS UNBOUNDED PRECEDING) AS grp","Here seq is the row order. Name the running count grp. It increases only on a non-NULL value."],
          ["MAX(value) OVER (PARTITION BY entity_id, grp)","In the next query, copy each group’s only known value to all its rows. Group zero has no known value."],
          ["LAG(value) OVER (PARTITION BY entity_id ORDER BY seq)","Read just the prior row. A second consecutive gap can return NULL."]
        ]),
        table("Forward fill in time order", "Input|COUNT(value) over rows so far|MAX within count group", [
          [null,0,null],
          [8,1,8],
          [null,1,8],
          [3,2,3],
          [null,2,3]
        ]),
        "A running MAX over the full history would keep 8 when a new reading falls to 3. Restarting the group allows the carried value to decrease.",
        table("Why not just take the previous value?", "Input|LAG(value)|Forward fill", [
          [9,null,9],
          [null,9,9],
          [null,null,9],
          [4,null,4]
        ])
      ],
      example("Recover a changing setting", "Fill missing levels from earlier observations of the same device. Leave leading gaps empty.",
        table("settings", "device|seq|level", [
          [1,1,null],
          [1,2,9],
          [1,3,null],
          [1,4,4],
          [1,5,null],
          [2,1,null]
        ]),
        sql(`WITH runs AS (
  SELECT *, COUNT(level) OVER (
    PARTITION BY device ORDER BY seq ROWS UNBOUNDED PRECEDING
  ) AS grp
  FROM settings
)
SELECT device, seq, grp, MAX(level) OVER (PARTITION BY device, grp) AS filled
FROM runs ORDER BY device, seq;`),
        table("runs · COUNT(level) advances on non-NULL values", "device|seq|level|grp", [
          [1,1,null,0],
          [1,2,9,1],
          [1,3,null,1],
          [1,4,4,2],
          [1,5,null,2],
          [2,1,null,0]
        ]),
        table("Result", "device|seq|grp|filled", [
          [1,1,0,null],
          [1,2,1,9],
          [1,3,1,9],
          [1,4,2,4],
          [1,5,2,4],
          [2,1,0,null]
        ]),
        "At sequence 4 the group changes to 2, so 4 displaces 9. Device 2 starts its own group 0. No value crosses the device boundary."
      )
    ),
    lesson("consecutive-values", "Consecutive Values", [1115],
      "Count interruptions for one target value or use LAG to find runs of every value.",
      guide("Does the question name one target value, or can any repeated value qualify?",
        ["Order the events for each entity. Two events are consecutive if no other event comes between them, even if their sequence numbers skip.","Assign a run_id to each row before filtering. Keep the same ID throughout a run.","Group by entity and run_id. Use HAVING COUNT(*) to keep runs that reach the required length."],
        "Keep the full sequence until you assign run IDs. Filtering out a different state too early joins the runs on either side of it."),
      [
        table("Choose a method", "Method|What to count", [
          ["COUNT(CASE … END) OVER (…)","One target value. Count each interruption, then keep only the target rows. The count stays constant during a streak."],
          ["LAG → CASE → SUM","Every value. Compare each row with the previous one. Add 1 for the first row or a change, and 0 otherwise."]
        ]),
        "Both methods use the same ordering rule. PARTITION BY restarts the calculation for each entity. ORDER BY determines which event comes next. ROWS UNBOUNDED PRECEDING makes the running count or sum include every row through the current one."
      ],
      example("1. One target value · Count interruptions", "For each account, return the first sequence number, last sequence number and length of every streak of at least three declined payments. Each status is declined or paid. Sequence numbers are unique within an account and may have gaps.",
        table("payments", "account|seq|status", [
          ["A",1,"declined"],["A",2,"declined"],["A",3,"paid"],["A",4,"declined"],["A",6,"declined"],["A",7,"declined"],
          ["B",1,"declined"],["B",2,"paid"],["B",3,"declined"]
        ]),
        sql(`WITH runs AS (
    SELECT
        account,
        seq,
        status,
        COUNT(CASE WHEN status != 'declined' THEN 1 END) OVER (
            PARTITION BY account
            ORDER BY seq
            ROWS UNBOUNDED PRECEDING
        ) AS run_id
    FROM payments
)
SELECT
    account,
    MIN(seq) AS first_seq,
    MAX(seq) AS last_seq,
    COUNT(*) AS declines
FROM runs
WHERE status = 'declined'
GROUP BY account, run_id
HAVING COUNT(*) >= 3
ORDER BY account, first_seq;`),
        table("1. Count paid events before filtering", "account|seq|status|CASE result|run_id", [
          ["A",1,"declined",null,0],["A",2,"declined",null,0],["A",3,"paid",1,1],
          ["A",4,"declined",null,1],["A",6,"declined",null,1],["A",7,"declined",null,1],
          ["B",1,"declined",null,0],["B",2,"paid",1,1],["B",3,"declined",null,1]
        ]),
        "The CASE result column shows what COUNT receives. A decline produces NULL, which COUNT skips. A paid event produces 1. For account A, the payment at sequence 3 changes run_id from 0 to 1. Account B starts its own count at 0.",
        table("2. After WHERE status = 'declined'", "account|seq|status|run_id", [
          ["A",1,"declined",0],["A",2,"declined",0],["A",4,"declined",1],["A",6,"declined",1],["A",7,"declined",1],
          ["B",1,"declined",0],["B",3,"declined",1]
        ]),
        table("3. Grouped streaks before HAVING", "account|run_id|first_seq|last_seq|declines", [
          ["A",0,1,2,2],["A",1,4,7,3],["B",0,1,1,1],["B",1,3,3,1]
        ]),
        "HAVING keeps only groups with at least three rows. Sequence numbers 4, 6 and 7 are adjacent events for A. COUNT(*) returns 3, while subtracting the endpoints would incorrectly count a payment at 5.",
        table("Result", "account|first_seq|last_seq|declines", [["A",4,7,3]])
      ),
      example("2. Every state · Use LAG and a running SUM", "For each sensor, find every run of at least three readings in the same state. Return the state and the first and last sequence numbers. Each state is non-NULL. Sequence numbers are unique within a sensor and may have gaps.",
        table("readings", "sensor|seq|state", [
          ["East",10,"idle"],["East",11,"idle"],["East",12,"busy"],
          ["East",14,"idle"],["East",16,"idle"],["East",17,"idle"],
          ["West",10,"idle"],["West",12,"busy"],["West",13,"busy"],["West",15,"busy"]
        ]),
        "Both idle and busy can qualify. Compare each reading with the previous reading from the same sensor. Keep all states in the sequence.",
        sql(`WITH tagged AS (
    SELECT
        sensor,
        seq,
        state,
        LAG(state) OVER (
            PARTITION BY sensor
            ORDER BY seq
        ) AS prev_state
    FROM readings
),
runs AS (
    SELECT
        sensor,
        seq,
        state,
        SUM(CASE WHEN state = prev_state THEN 0 ELSE 1 END) OVER (
            PARTITION BY sensor
            ORDER BY seq
            ROWS UNBOUNDED PRECEDING
        ) AS run_id
    FROM tagged
)
SELECT
    sensor,
    state,
    MIN(seq) AS first_seq,
    MAX(seq) AS last_seq
FROM runs
GROUP BY sensor, state, run_id
HAVING COUNT(*) >= 3
ORDER BY sensor, first_seq;`),
        table("1. tagged · LAG reads the previous state", "sensor|seq|state|prev_state", [
          ["East",10,"idle",null],["East",11,"idle","idle"],["East",12,"busy","idle"],
          ["East",14,"idle","busy"],["East",16,"idle","idle"],["East",17,"idle","idle"],
          ["West",10,"idle",null],["West",12,"busy","idle"],["West",13,"busy","busy"],["West",15,"busy","busy"]
        ]),
        "At East 14, LAG reads the busy state at 12 even though 13 is absent. West starts a new partition, so its first prev_state is NULL even though East ended in idle.",
        table("2. How CASE and SUM produce run_id", "sensor|seq|state|prev_state|CASE result|run_id", [
          ["East",10,"idle",null,1,1],["East",11,"idle","idle",0,1],["East",12,"busy","idle",1,2],
          ["East",14,"idle","busy",1,3],["East",16,"idle","idle",0,3],["East",17,"idle","idle",0,3],
          ["West",10,"idle",null,1,1],["West",12,"busy","idle",1,2],["West",13,"busy","busy",0,2],["West",15,"busy","busy",0,2]
        ]),
        "The CASE result shows the input to SUM. Equal states add 0. A change adds 1. On the first row, comparing the state with NULL gives UNKNOWN, so CASE takes ELSE 1. The running sum starts at 1 for each sensor.",
        table("3. Grouped runs before HAVING", "sensor|state|run_id|first_seq|last_seq|COUNT(*)", [
          ["East","idle",1,10,11,2],["East","busy",2,12,12,1],["East","idle",3,14,17,3],
          ["West","idle",1,10,10,1],["West","busy",2,12,15,3]
        ]),
        "East has five idle readings across two runs. Grouping by sensor and state alone would merge them. Including run_id keeps the two runs separate, so only the three readings in run 3 qualify for East.",
        table("Result", "sensor|state|first_seq|last_seq", [
          ["East","idle",14,17],["West","busy",12,15]
        ]),
        "For idle runs alone, you could filter to idle after computing run_id. Counting non-idle readings would give the same streaks with one fewer window calculation. Repeated Sensor States asks for every state, so keep them all."
      )
    )
  ]),
  chapter("analytics", "Business Analytics Patterns", "Compare new and returning users, measure retention and track conversions and cancellations.", [
    lesson("new-returning", "New vs. Returning Users", [1108],
      "Classify active users by their first recorded day.",
      guide("Is this the first day a user appears?",
        ["Deduplicate user and day.","Find each user’s first date over all history.","Count new and returning users separately by day."],
        "Limiting the history too soon turns returning users into new ones."),
      [
        table("One user per day", "Expression|Meaning", [
          ["SELECT DISTINCT uid, day","Remove repeat events within a day."],
          ["MIN(day) OVER (PARTITION BY uid)","Find the first day across all history for each user."],
          ["day = first_day","A user is new on the first day and returning on later days."]
        ])
      ],
      example("Daily customer mix", "Count new and returning customers per purchase day. The input covers the full history.",
        table("orders", "uid|day", [
          [1,"2025-01-01"],
          [1,"2025-01-02"],
          [1,"2025-01-02"],
          [2,"2025-01-02"]
        ]),
        sql(`WITH days AS (
    SELECT DISTINCT uid, day FROM orders
), tagged AS (
    SELECT uid, day, MIN(day) OVER (PARTITION BY uid) AS first_day
    FROM days
)
SELECT day,
       SUM(CASE WHEN day = first_day THEN 1 ELSE 0 END) AS new_users,
       SUM(CASE WHEN day > first_day THEN 1 ELSE 0 END) AS returning
FROM tagged GROUP BY day ORDER BY day;`),
        table("days", "uid|day", [
          [1,"2025-01-01"],
          [1,"2025-01-02"],
          [2,"2025-01-02"]
        ]),
        table("tagged", "uid|day|first_day", [
          [1,"2025-01-01","2025-01-01"],
          [1,"2025-01-02","2025-01-01"],
          [2,"2025-01-02","2025-01-02"]
        ]),
        table("Result", "day|new_users|returning", [
          ["2025-01-01",1,0],
          ["2025-01-02",1,1]
        ])
      )
    ),
    lesson("cohort-age", "Cohort Age", [1024],
      "Compare signup groups by counting active members in month 0, month 1 and beyond.",
      guide("Which signup group had more active members in the calendar month after joining?",
        ["Label each member with their signup month. Everyone with the same label belongs to one cohort.",
         "For each visit on or after signup, count the calendar month boundaries since the member joined. Call this offset age.",
         "Group by cohort and age. Count each active member once per group."],
        "Grouping by age alone pools all signup months. Grouping by cohort alone counts a member once across their entire history. Keep both columns to compare cohorts at the same age."),
      [
        "A monthly activity report mixes new signups with people who joined earlier. Cohort analysis separates them so you can compare groups at the same point after signup. Age 0 is each group’s signup month. Age 1 is the next calendar month, even if only one day has passed.",
        table("How to build one row per cohort and age", "SQL|What it does", [
          ["WHERE day >= joined","Discard visits before signup. Compare the full dates so an earlier visit in the same month is excluded."],
          ["CAST(DATE_TRUNC('month', joined) AS DATE) AS cohort","Label each member with the first day of their signup month. This label stays the same for every visit."],
          ["EXTRACT(YEAR FROM day) - EXTRACT(YEAR FROM joined)","Find the year difference (year_gap)."],
          ["EXTRACT(MONTH FROM day) - EXTRACT(MONTH FROM joined)","Find the difference in month numbers (month_gap). This can be negative across New Year."],
          ["12 * year_gap + month_gap AS age","Convert the year difference to months and add the month difference. The query below puts both expressions directly into this formula."],
          ["GROUP BY cohort, age","Keep signup groups separate and give each group one row for every age with activity."],
          ["COUNT(DISTINCT id) AS active","Count each member once within the group, regardless of how many times they visited."]
        ]),
        "Hold age fixed to compare signup groups at the same stage. Hold cohort fixed to follow one group over time. The result measures active members. To calculate a retention rate, you would also need the size of each cohort."
      ],
      example("Compare December and January signups", "For each signup month, count distinct members who visited in each month with activity. Which group had more active members in month 1?",
        table("members", "id|joined", [
          ["Ava","2024-12-31"],
          ["Ben","2024-12-04"],
          ["Cara","2025-01-03"],
          ["Dan","2025-01-20"]
        ]),
        table("activity", "id|day", [
          ["Ben","2024-12-20"],
          ["Ava","2024-12-31"],
          ["Ava","2025-01-01"],
          ["Ava","2025-01-05"],
          ["Cara","2025-01-05"],
          ["Dan","2025-01-18"],
          ["Dan","2025-01-20"],
          ["Cara","2025-02-01"],
          ["Dan","2025-02-07"]
        ]),
        sql(`WITH ages AS (
  SELECT id, CAST(DATE_TRUNC('month', joined) AS DATE) AS cohort,
         12 * (EXTRACT(YEAR FROM day) - EXTRACT(YEAR FROM joined))
            + EXTRACT(MONTH FROM day) - EXTRACT(MONTH FROM joined) AS age
  FROM members JOIN activity USING (id) WHERE day >= joined
)
SELECT cohort, age, COUNT(DISTINCT id) AS active
FROM ages GROUP BY cohort, age ORDER BY cohort, age;`),
        table("1. Match visits to members and check the signup date", "id|joined|day|day >= joined", [
          ["Ben","2024-12-04","2024-12-20",true],
          ["Ava","2024-12-31","2024-12-31",true],
          ["Ava","2024-12-31","2025-01-01",true],
          ["Ava","2024-12-31","2025-01-05",true],
          ["Cara","2025-01-03","2025-01-05",true],
          ["Dan","2025-01-20","2025-01-18",false],
          ["Dan","2025-01-20","2025-01-20",true],
          ["Cara","2025-01-03","2025-02-01",true],
          ["Dan","2025-01-20","2025-02-07",true]
        ]),
        "Dan’s January 18 visit came before he joined. Comparing just the months would keep it by mistake.",
        table("2. The same visit date can have two different ages", "id|day|cohort|12 × year gap + month gap|age", [
          ["Ava","2025-01-05","2024-12-01","12 × 1 + (1 − 12)",1],
          ["Cara","2025-01-05","2025-01-01","12 × 0 + (1 − 1)",0]
        ]),
        "January is Ava’s first month after signup and Cara’s signup month. To compare them at age 1, look at Ava in January and Cara in February.",
        table("ages · one row per valid visit", "id|cohort|age", [
          ["Ben","2024-12-01",0],
          ["Ava","2024-12-01",0],
          ["Ava","2024-12-01",1],
          ["Ava","2024-12-01",1],
          ["Cara","2025-01-01",0],
          ["Dan","2025-01-01",0],
          ["Cara","2025-01-01",1],
          ["Dan","2025-01-01",1]
        ]),
        "Each pair of cohort and age forms a separate group. Ava visited twice in January, so her ID appears twice in the same group. DISTINCT counts her once.",
        table("3. GROUP BY cohort, age", "cohort|age|IDs in group|Distinct IDs", [
          ["2024-12-01",0,"Ben, Ava","Ben, Ava"],
          ["2024-12-01",1,"Ava, Ava","Ava"],
          ["2025-01-01",0,"Cara, Dan","Cara, Dan"],
          ["2025-01-01",1,"Cara, Dan","Cara, Dan"]
        ]),
        table("Result", "cohort|age|active", [
          ["2024-12-01",0,2],
          ["2024-12-01",1,1],
          ["2025-01-01",0,2],
          ["2025-01-01",1,2]
        ]),
        "The January cohort had more active members in month 1. Dropping cohort from GROUP BY would combine both groups and hide that difference.",
        recap("Why keep cohort in GROUP BY? Compare age 1 only", "Grouping|Signup cohort|Activity month|Distinct IDs|Count", [
          ["GROUP BY cohort, age","Dec 2024","Jan 2025","Ava",1],
          ["GROUP BY cohort, age","Jan 2025","Feb 2025","Cara, Dan",2],
          ["GROUP BY age","Both","Jan and Feb 2025","Ava, Cara, Dan",3]
        ])
      )
    ),
    lesson("retention", "Cohort Retention", [102],
      "Choose the population, return event, observation window, and counting unit.",
      guide("Did each eligible user return on the target day?",
        ["Exclude users whose observation window is incomplete.","Check for at least one return on the target day.","Aggregate the return flag by signup cohort."],
        "Repeated activity must not increase the denominator."),
      [
        "Retention is the fraction of eligible people who return during a specified period. Subtract the signup date from the activity date to get the day offset. Signup is day zero. Let n be the number of days in the chosen horizon.",
        table("Three ways to define a return", "Expression|Meaning", [
          ["offset_days = n","Return on day n exactly."],
          ["offset_days BETWEEN 1 AND n","Return at least once during the next n days."],
          ["offset_days >= n","Return on day n or later, through the observation cutoff."]
        ]),
        "Exclude cohorts that have not had enough time to reach the required horizon. For open-ended windows, report the cutoff because older cohorts have had longer to return.",
        "Count a person once even if they return repeatedly. For several horizons sharing a denominator, require enough history for the longest one."
      ],
      example("Compute mature Day-7 retention", "For each eligible cohort, count members who returned exactly seven calendar days after signup.",
        table("signups", "user_id|signup_day", [
          [1,"2025-06-01"],
          [2,"2025-06-01"],
          [3,"2025-06-02"],
          [4,"2025-06-03"]
        ]),
        table("activity", "user_id|active_day", [
          [1,"2025-06-01"],
          [1,"2025-06-08"],
          [1,"2025-06-08"],
          [1,"2025-06-10"],
          [2,"2025-06-01"],
          [2,"2025-06-07"],
          [3,"2025-06-09"]
        ]),
        table("Report cutoff", "data_through", [
          ["2025-06-09"]
        ]),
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
SELECT signup_day, SUM(CASE WHEN returned_d7 THEN 1 ELSE 0 END) AS returned,
       COUNT(*) AS eligible
FROM flags GROUP BY signup_day ORDER BY signup_day;`),
        table("Eligibility test", "user_id|signup_day|signup_day + 7|Eligible?", [
          [1,"2025-06-01","2025-06-08",true],
          [2,"2025-06-01","2025-06-08",true],
          [3,"2025-06-02","2025-06-09",true],
          [4,"2025-06-03","2025-06-10",false]
        ]),
        table("flags", "user_id|signup_day|returned_d7", [
          [1,"2025-06-01",true],
          [2,"2025-06-01",false],
          [3,"2025-06-02",true]
        ]),
        table("Result", "signup_day|returned|eligible", [
          ["2025-06-01",1,2],
          ["2025-06-02",1,1]
        ]),
        recap("Day 7 retention · CAST(returned AS NUMERIC) / eligible", "signup_day|returned|eligible|Rate", [
          ["2025-06-01",1,2,"50%"],
          ["2025-06-02",1,1,"100%"]
        ]),
        "EXISTS counts a returning member once, even when several events match. The cutoff applies to the target date."
      )
    ),
    lesson("funnel", "Conversion Funnels", [101],
      "Track a sequence of events with CTEs, LEFT JOIN and MIN.",
      guide("Must events occur in a specific order before a deadline?",
        ["Find the first view per user.","LEFT JOIN valid later carts and keep the earliest.","Repeat for payment after the cart."],
        "Taking an independent MIN for every event type can select an early payment."),
      [
        "A funnel counts how many users or sessions reach ordered steps. Pick one counting unit and a starting event. For each later step, search within that unit after the preceding step and before the deadline.",
        table("Earliest qualifying event per step", "Expression|Meaning", [
          ["MIN(event_time)","After restricting to a step, return its earliest qualifying time. No known time gives NULL."],
          ["event_time > previous_time AND event_time < deadline","Require a strict sequence and exclude the deadline itself."],
          ["LEFT JOIN ... ON ...","Keep each user even if the next step is missing. Put time and event conditions in ON."]
        ]),
        "Calculate the deadline from the step specified by the question. If a required time is NULL, a comparison with it is UNKNOWN.",
        table("Use a consistent counting unit", "Transition|Numerator|Denominator", [
          ["View to cart","Units reaching a valid cart","Units reaching a view"],
          ["Cart to payment","Units reaching a valid payment","Units reaching a valid cart"]
        ]),
        "Count each unit once per step. For a transition rate, divide the count reaching the next step by the count reaching the preceding one."
      ],
      example("Measure conversion after each user’s first view", "Find a cart and purchase in order within one hour of the first view. Require strictly increasing timestamps. First show the timestamps for each user. Then count how many users reached each step.",
        table("events", "user_id|kind|event_at", [
          [1,"view","2025-06-01 09:00:00"],
          [1,"purchase","2025-06-01 09:02:00"],
          [1,"cart","2025-06-01 09:10:00"],
          [1,"purchase","2025-06-01 09:30:00"],
          [2,"view","2025-06-01 09:05:00"],
          [2,"cart","2025-06-01 09:20:00"],
          [2,"purchase","2025-06-01 10:05:00"],
          [3,"purchase","2025-06-01 09:04:00"],
          [3,"view","2025-06-01 09:08:00"]
        ]),
        sql(funnelDetail),
        table("first_view", "user_id|viewed_at", [
          [1,"2025-06-01 09:00:00"],
          [2,"2025-06-01 09:05:00"],
          [3,"2025-06-01 09:08:00"]
        ]),
        table("carts · first qualifying cart per user", "user_id|viewed_at|cart_at", [
          [1,"2025-06-01 09:00:00","2025-06-01 09:10:00"],
          [2,"2025-06-01 09:05:00","2025-06-01 09:20:00"],
          [3,"2025-06-01 09:08:00",null]
        ]),
        table("After the cart lookup · check purchases against the original deadline", "user_id|cart_at|Exclusive cutoff|Purchase test", [
          [1,"2025-06-01 09:10","2025-06-01 10:00","09:02 is too early. Keep 09:30."],
          [2,"2025-06-01 09:20","2025-06-01 10:05","Exactly at cutoff"],
          [3,null,"2025-06-01 10:08","No qualifying cart"]
        ]),
        table("Step 1 · One row per user", "user_id|viewed_at|cart_at|paid_at", [
          [1,"2025-06-01 09:00:00","2025-06-01 09:10:00","2025-06-01 09:30:00"],
          [2,"2025-06-01 09:05:00","2025-06-01 09:20:00",null],
          [3,"2025-06-01 09:08:00",null,null]
        ]),
        "Step 2. Put the final purchase lookup in a CTE called paid. It keeps all three viewers, including those who never purchased. With one row per user, COUNT(*) would count all three at every step. COUNT(column) skips NULLs.",
        sql(funnelCounts),
        recap("Step 2 · Users who reached each step", "viewed_users|cart_users|paid_users", [
          [3,2,1]
        ]),
        "User 2 purchases exactly at the excluded upper bound. User 3 purchases before viewing and has no cart."
      )
    ),
    lesson("business-metrics", "Cancellation Rates", [118],
      "Count each eligible order once, even when it has several cancellation events.",
      guide("Can several cancellation records refer to one order?",
        ["Make one cancellation flag per order.","Count flagged orders and eligible orders by market.","Divide safely, preserving empty markets."],
        "Counting joined events can give a single order several votes."),
      [
        "Metric grain defines what counts as one observation. A rate divides the number of qualifying units by the number of eligible units. Use the same unit in both counts.",
        table("Choosing counts for a rate", "Expression|Meaning", [
          ["EXISTS (SELECT ...)","Produce a single true or false flag for each outer row, even with repeated matches."],
          ["COUNT(CASE WHEN qualifies THEN unit_id END)","Count qualifying units when each unit has one row and a required ID."],
          ["COUNT(DISTINCT unit_id)","Count known units once if a join repeats them. Apply the same deduplication rule to the numerator."],
          ["NULLIF(denominator, 0)","Return NULL for a zero denominator. Cast the numerator to numeric before division."]
        ]),
        input("orders", "order_id|status", [
          [11,"cancelled"],
          [12,"completed"]
        ]),
        input("items", "order_id|line_id", [
          [11,1],
          [11,2],
          [11,3],
          [12,4]
        ]),
        table("How does the counting unit affect the cancellation rate?", "Unit|Cancelled|Total|Rate", [
          ["Orders",1,2,"50%"],
          ["Items",3,4,"75%"]
        ])
      ],
      example("One flag per order", "Treat repeat cancellation records as one outcome.",
        table("orders", "order_id|market_id", [
          [11,"A"],
          [12,"A"],
          [21,"B"]
        ]),
        table("cancellations", "order_id", [
          [11],
          [11],
          [11]
        ]),
        sql(`SELECT o.order_id, o.market_id,
       EXISTS (SELECT 1 FROM cancellations c
               WHERE c.order_id = o.order_id) AS is_cancelled
FROM orders o ORDER BY o.order_id;`),
        table("Matching cancellation rows before EXISTS", "order_id|Matching rows", [
          [11,3],
          [12,0],
          [21,0]
        ]),
        table("order_flags", "order_id|market_id|is_cancelled", [
          [11,"A",true],
          [12,"A",false],
          [21,"B",false]
        ])
      ),
      example("Report cancellations by market", "Include all markets. Count each order at most once even if it has repeated cancellation events.",
        table("markets", "market_id", [
          ["A"],
          ["B"],
          ["C"]
        ]),
        table("order_flags", "order_id|market_id|is_cancelled", [
          [11,"A",true],
          [12,"A",false],
          [21,"B",false]
        ]),
        sql(`SELECT m.market_id,
       1.0 * COUNT(CASE WHEN o.is_cancelled THEN o.order_id END)
           / NULLIF(COUNT(o.order_id), 0) AS cancellation_rate
FROM markets m LEFT JOIN order_flags o USING (market_id)
GROUP BY m.market_id
ORDER BY m.market_id;`),
        table("Counts before division", "market_id|Cancelled orders|Known order IDs|NULLIF denominator", [
          ["A",1,2,2],
          ["B",0,1,1],
          ["C",0,0,null]
        ]),
        table("Final metrics including a market with no orders", "market_id|cancellation_rate", [
          ["A",0.5],
          ["B",0],
          ["C",null]
        ]),
        "Market A contributes one cancelled order to the numerator, even though the source contains three cancellation events. Market C stays in the result with an undefined rate."
      )
    )
  ]),
  chapter("time-intervals", "Time Intervals", "Match a point in time, detect overlaps, merge periods and find peak activity.", [
    lesson("intervals", "Point-in-Time Joins", [1060,109],
      "Use a range join to match an event to the version valid at that instant.",
      guide("Which version applied when an event occurred?",
        ["Join on the entity key.","Check start <= event_time and event_time < end.","Allow an open end explicitly."],
        "BETWEEN includes both endpoints and can match two versions."),
      [
        "A non-equi join uses a comparison such as < or >= in its matching rule. A half-open interval includes its start and excludes its end.",
        table("Match a point to a time interval", "Expression|Meaning", [
          ["event_time >= start_time","The event may occur exactly at the start."],
          ["event_time < end_time","An event exactly at the end falls outside this interval."],
          ["event_time < end_time OR end_time IS NULL","Use this upper bound only when NULL means the interval is still open."]
        ]),
        "Match the entity key first. Combine the bounds with AND and keep the open-end test in parentheses.",
        input("versions", "version|starts_at|ends_at", [
          ["A","10:00","11:00"],
          ["B","11:00","12:00"]
        ]),
        table("Match an event to a version", "event_at|event_at >= starts_at AND event_at < ends_at|event_at BETWEEN starts_at AND ends_at", [
          ["10:00","A","A"],
          ["10:59","A","A"],
          ["11:00","B","A and B"]
        ]),
        "If the next version starts at 11:00, an event at 11:00 belongs to that version alone. BETWEEN includes both endpoints and would match both adjacent versions."
      ],
      example("Price at the time of sale", "Find the price in effect for each sale. A NULL end means the price is still valid. Keep sales with no known price.",
        table("sales", "id|sku|sold_on", [
          [1,"A","2026-05-31"],
          [2,"A","2026-06-01"],
          [3,"B","2026-06-01"]
        ]),
        table("prices", "sku|valid_from|valid_to|price", [
          ["A","2026-05-01","2026-06-01",12],
          ["A","2026-06-01",null,15]
        ]),
        sql(`SELECT s.id, p.price
FROM sales AS s
LEFT JOIN prices AS p
  ON s.sku = p.sku
 AND s.sold_on >= p.valid_from
 AND (s.sold_on < p.valid_to OR p.valid_to IS NULL)
ORDER BY s.id;`),
        table("Which version matches?", "sale|First price|Second price", [
          [1,"In range","Too early"],
          [2,"Already ended","Starts that day"],
          [3,"Different SKU","Different SKU"]
        ]),
        table("Result", "id|price", [
          [1,12],
          [2,15],
          [3,null]
        ]),
        "The time conditions stay in ON so sale 3 survives. Overlapping price versions for one SKU could still duplicate a sale."
      ),
      example("Find the customer region at purchase time", "Return each purchase with the customer region valid at the purchase timestamp, preserving purchases whose dimension version has not arrived.",
        table("customer_dim", "customer_id|region|valid_from|valid_to", [
          [7,"East","2025-01-01","2025-07-01"],
          [7,"West","2025-07-01",null]
        ]),
        table("purchases", "purchase_id|customer_id|purchased_at", [
          [101,7,"2025-06-30"],
          [102,7,"2025-07-01"],
          [103,9,"2025-07-01"]
        ]),
        sql(`SELECT f.purchase_id, f.customer_id, CAST(f.purchased_at AS DATE) AS purchase_day, d.region
FROM purchases f LEFT JOIN customer_dim d
  ON f.customer_id = d.customer_id
 AND f.purchased_at >= d.valid_from
 AND (d.valid_to IS NULL OR f.purchased_at < d.valid_to)
ORDER BY f.purchase_id;`),
        table("Check each candidate interval", "purchase_id|region|At or after start?|Before end or open?|Match?", [
          [101,"East",true,true,true],
          [101,"West",false,true,false],
          [102,"East",true,false,false],
          [102,"West",true,true,true],
          [103,null,null,null,false]
        ]),
        table("Result at the history boundary", "purchase_id|customer_id|purchase_day|region", [
          [101,7,"2025-06-30","East"],
          [102,7,"2025-07-01","West"],
          [103,9,"2025-07-01",null]
        ]),
        "The July 1 purchase matches only the new region. A gap gives a NULL region. Overlapping periods could produce two matches for one purchase.",
        recap("What happens after a July move?", "Question|Type 1|Type 2", [
          ["Region on a June sale","Current region","June region"],
          ["Which row is current?","Only row","Open end, valid_to IS NULL"]
        ])
      )
    ),
    lesson("overlapping-intervals", "Interval Overlap", [1018],
      "Detect conflicts between two time ranges and return each matching pair once.",
      guide("Which bookings conflict on one resource?",
        ["Match the resource and keep one ID order.","Check each start against the other end.","Handle open ends explicitly."],
        "Touching endpoints do not overlap in half-open intervals."),
      [
        "Label two nonempty intervals a and b. Each includes starts_at and excludes ends_at. They overlap only if both tests below hold.",
        table("Tests for half-open ranges", "Required condition|What it rules out", [
          ["a.starts_at < b.ends_at","B finishes at or before the start of A."],
          ["b.starts_at < a.ends_at","A finishes at or before the start of B."]
        ]),
        input("Booking A", "starts_at|ends_at", [
          ["10:00","11:00"]
        ]),
        table("Compare each booking with A", "b.starts_at|b.ends_at|Overlap?|Shared time", [
          ["09:00","10:00","No","Touches the start of A"],
          ["09:45","10:15","Yes","10:00 to 10:15"],
          ["10:20","10:40","Yes","10:20 to 10:40"],
          ["11:00","12:00","No","Touches the end of A"]
        ]),
        "Use AND between the tests. A shared endpoint alone gives no overlap.",
        "If NULL means an end is open, allow that comparison to pass with IS NULL. Keep each OR inside parentheses so the other conditions still apply."
      ],
      example("Find conflicting reservations", "For each resource, list every pair of overlapping bookings once. All bookings start on the same day. A NULL end means the booking stays open.",
        table("bookings", "id|resource_id|starts_at|ends_at", [
          [1,7,"10:00","11:00"],
          [2,7,"09:45","10:15"],
          [3,7,"11:00","12:00"],
          [4,7,"10:30",null],
          [5,8,"10:00","11:00"],
          [6,8,"10:45","11:15"]
        ]),
        "Bookings 1 and 5 have identical times but reserve different resources. Booking 6 overlaps both. It conflicts only with booking 5 because they both reserve resource 8.",
        sql(`SELECT a.resource_id, a.id AS first_id, b.id AS second_id
FROM bookings AS a
JOIN bookings AS b
  ON a.resource_id = b.resource_id
 AND a.id < b.id
 AND (b.ends_at IS NULL OR a.starts_at < b.ends_at)
 AND (a.ends_at IS NULL OR b.starts_at < a.ends_at)
ORDER BY a.resource_id, a.id, b.id;`),
        table("Which bookings can conflict with booking 6?", "a.id|a.resource_id|b.id|b.resource_id|Same resource?", [
          [1,7,6,8,false],
          [2,7,6,8,false],
          [3,7,6,8,false],
          [4,7,6,8,false],
          [5,8,6,8,true]
        ]),
        "The resource check rules out all pairs across resources. Within each resource, a.id < b.id excludes self-matches and keeps only one direction of each pair. That leaves six pairs for resource 7 and one for resource 8.",
        table("All same-resource pairs with a.id < b.id", "resource_id|a.id|b.id|Shared time|Overlap?", [
          [7,1,2,"10:00 to 10:15",true],
          [7,1,3,"Touch at 11:00",false],
          [7,1,4,"10:30 to 11:00",true],
          [7,2,3,"None",false],
          [7,2,4,"None",false],
          [7,3,4,"11:00 to 12:00",true],
          [8,5,6,"10:45 to 11:00",true]
        ]),
        table("Result", "resource_id|first_id|second_id", [
          [7,1,2],
          [7,1,4],
          [7,3,4],
          [8,5,6]
        ]),
        "Bookings 1 and 3 share only an endpoint, so the strict comparisons exclude them. Booking 4 stays open after 10:30 and conflicts with both."
      )
    ),
    lesson("merge-intervals", "Merge Overlapping Intervals", [1116],
      "Combine overlapping or touching ranges, including intervals nested inside longer ones.",
      guide("Do you need one continuous period of coverage for each group of connected intervals?",
        ["Sort each entity’s intervals by start, then by a unique ID.","Compare each start with the furthest end among all earlier rows.","Number the blocks with a running sum. Take the earliest start and latest end per block."],
        "LAG(end_at) sees only the previous interval. A longer, earlier interval can still cover the current start."),
      [
        table("Decide where coverage breaks", "Expression|Meaning", [
          ["ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING","Consider all earlier rows. Exclude the current interval."],
          ["MAX(end_at) OVER (...)","Find the furthest end reached so far in that frame. The first row has no prior end."],
          ["prior_end IS NULL OR start_at > prior_end","Start a new block after a gap. This rule merges touching intervals."],
          ["prior_end IS NULL OR start_at >= prior_end","For half-open intervals, use this rule if touching periods must stay separate."]
        ]),
        "Assume each interval has a known start and end, with start strictly before end. A pairwise overlap join reports conflicts. Merging gives the periods covered at least once."
      ],
      example("Combine periods of coverage", "For each policy, merge intervals that overlap or meet exactly. The endpoints are minutes from midnight. Each period includes its start and excludes its end.",
        table("coverage", "policy|id|start_at|end_at", [
          ["A",1,1,10],["A",2,3,5],["A",3,8,15],["A",4,20,25],["B",5,4,8],["B",6,8,12]
        ]),
        sql(`WITH prior AS (
    SELECT policy, id, start_at, end_at,
           MAX(end_at) OVER (
               PARTITION BY policy ORDER BY start_at, id
               ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
           ) AS prior_end
    FROM coverage
), blocks AS (
    SELECT policy, start_at, end_at,
           SUM(CASE WHEN prior_end IS NULL OR start_at > prior_end
                    THEN 1 ELSE 0 END) OVER (
               PARTITION BY policy ORDER BY start_at, id ROWS UNBOUNDED PRECEDING
           ) AS block_id
    FROM prior
)
SELECT policy, MIN(start_at) AS starts, MAX(end_at) AS ends
FROM blocks
GROUP BY policy, block_id
ORDER BY policy, starts;`),
        table("prior · compare the previous end with the furthest end", "policy|id|start_at|end_at|LAG(end_at)|prior_end", [
          ["A",1,1,10,null,null],["A",2,3,5,10,10],["A",3,8,15,5,10],["A",4,20,25,15,15],
          ["B",5,4,8,null,null],["B",6,8,12,8,8]
        ]),
        table("blocks · add the boundary flags", "policy|start_at|end_at|New block?|block_id", [
          ["A",1,10,1,1],["A",3,5,0,1],["A",8,15,0,1],["A",20,25,1,2],["B",4,8,1,1],["B",8,12,0,1]
        ]),
        table("Result", "policy|starts|ends", [["A",1,15],["A",20,25],["B",4,12]]),
        "A’s third period starts at 8. The previous period ended at 5, but the first lasts until 10, so coverage continues. B’s periods meet at 8 and merge under the stated rule."
      )
    ),
    lesson("peak-concurrency", "Peak Concurrent Events", [1117],
      "Turn starts and ends into signed changes to find the busiest instant.",
      guide("How many events were active at the same time, and when did that count peak?",
        ["Emit +1 at each start and −1 at each end with UNION ALL.","Sum changes at the same time within each group.","Accumulate the changes in time order and take the maximum."],
        "When one event ends as another starts, processing starts first can invent a peak. For half-open intervals, combine all changes at the same instant before accumulating."),
      [
        table("Count active intervals", "Expression|Meaning", [
          ["start_at <= t AND t < end_at","An interval is active at its start and inactive at its end."],
          ["UNION ALL","Preserve every start and end, including simultaneous events."],
          ["SUM(delta)","Group by entity and time to get the net change."],
          ["SUM(net) OVER (PARTITION BY entity ORDER BY t ROWS UNBOUNDED PRECEDING)","Active count after the changes at t. It stays constant until the next change."],
          ["MAX(active)","Find the peak across the timeline in an outer query."]
        ]),
        "For a weighted peak, use the amount at the start and its negative at the end. This counts the total amount active at once."
      ],
      example("Peak active sessions by server", "Count sessions active at the same time on each server. Times are minutes from midnight. A session ending at minute 8 is already inactive at 8.",
        table("sessions", "server_id|session_id|start_at|end_at", [
          ["A",1,1,8],["A",2,3,6],["A",3,6,9],["B",4,2,5],["B",5,2,5],["B",6,4,6]
        ]),
        sql(`WITH events AS (
    SELECT server_id, start_at AS t, 1 AS delta FROM sessions
    UNION ALL
    SELECT server_id, end_at AS t, -1 AS delta FROM sessions
), changes AS (
    SELECT server_id, t, SUM(delta) AS net
    FROM events
    GROUP BY server_id, t
), timeline AS (
    SELECT server_id, t,
           SUM(net) OVER (
               PARTITION BY server_id ORDER BY t ROWS UNBOUNDED PRECEDING
           ) AS active
    FROM changes
)
SELECT server_id, MAX(active) AS peak
FROM timeline
GROUP BY server_id
ORDER BY server_id;`),
        table("events · sorted here by server and time", "server_id|t|delta", [
          ["A",1,1],["A",3,1],["A",6,-1],["A",6,1],["A",8,-1],["A",9,-1],
          ["B",2,1],["B",2,1],["B",4,1],["B",5,-1],["B",5,-1],["B",6,-1]
        ]),
        table("changes and timeline", "server_id|t|net|active", [
          ["A",1,1,1],["A",3,1,2],["A",6,0,2],["A",8,-1,1],["A",9,-1,0],
          ["B",2,2,2],["B",4,1,3],["B",5,-2,1],["B",6,-1,0]
        ]),
        table("Result", "server_id|peak", [["A",2],["B",3]]),
        "At minute 6 on A, one session ends and another starts. The count stays at 2. B’s two simultaneous starts both count, and the third session raises the peak to 3 at minute 4."
      )
    )
  ])
];

export const topics = chapters.flatMap(({ id, parts }, chapterIndex) =>
  parts.map((part, index) => ({
    ...part,
    chapterId: id,
    number: (chapterIndex + 1) + '.' + (index + 1)
  }))
);
