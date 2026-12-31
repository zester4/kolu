# QuickBooks actions

The QuickBooks Online actions for invoices, bills, payments, customers, items and reports. Slugs are from the Composio QuickBooks toolkit. QuickBooks is the book of record: every write here changes what the accountant sees, so most writes are approval-gated.

## Read the books

| Job | Action | Notes |
| --- | --- | --- |
| Company details | `QUICKBOOKS_GET_COMPANY_INFO` | Confirms which company the connection is on. Check this before any write if more than one company is possible. |
| Invoices | `QUICKBOOKS_LIST_INVOICES`, `QUICKBOOKS_QUERY_INVOICES`, `QUICKBOOKS_READ_INVOICE` | Query uses QuickBooks' SQL-like syntax, for example `SELECT * FROM Invoice WHERE Balance > '0'`. |
| Bills | `QUICKBOOKS_QUERY_BILLS`, `QUICKBOOKS_GET_BILL` | Use for what the business owes. |
| Payments | `QUICKBOOKS_QUERY_PAYMENTS` | Check before you record a payment, so it is not entered twice. |
| Customers and items | `QUICKBOOKS_QUERY_CUSTOMERS`, `QUICKBOOKS_READ_CUSTOMER`, `QUICKBOOKS_QUERY_ITEMS` | Search before you create. |
| What changed | `QUICKBOOKS_GET_CHANGED_ENTITIES` | Use for a sync since the last check. |

## Reports (read only)

- `QUICKBOOKS_GET_AGED_RECEIVABLES_REPORT`: who owes money and for how long. Start every collections review here.
- `QUICKBOOKS_GET_PROFIT_AND_LOSS_REPORT`: the P&L for a period.
- `QUICKBOOKS_GET_BALANCE_SHEET_REPORT`: the position at a date.
- `QUICKBOOKS_GET_GENERAL_LEDGER_REPORT`: the detail behind a number. Use it to explain a variance.

Reports carry the date range in their request. State the period in every answer.

## Write

| Job | Action | Notes |
| --- | --- | --- |
| Create an invoice | `QUICKBOOKS_CREATE_INVOICE` | Needs a customer and line items. Items must exist, so query them first. |
| Send an invoice | `QUICKBOOKS_SEND_INVOICE` | Emails the customer. Ask first. |
| Void an invoice | `QUICKBOOKS_VOID_INVOICE` | Zeroes the invoice and keeps the record. Ask first. |
| Record a payment | `QUICKBOOKS_CREATE_PAYMENT` | Apply it to the right invoice. Check the balance before and after. |
| Credit memo | `QUICKBOOKS_CREATE_CREDIT_MEMO` | The right way to reduce what a customer owes. |
| Enter a bill | `QUICKBOOKS_CREATE_BILL` | Enters what is owed. It does not pay it. |
| New customer | `QUICKBOOKS_CREATE_CUSTOMER` | Search by name and email first. Duplicates are hard to clean up. |
| New item | `QUICKBOOKS_CREATE_ITEM` | Use for a service or product the business sells and does not yet have. |

## Things that are not in this toolkit

`QUICKBOOKS_GET_INVOICE`, `QUICKBOOKS_QUERY`, `QUICKBOOKS_UPDATE_INVOICE` and `QUICKBOOKS_GET_CUSTOMER` are not available. Use `QUICKBOOKS_READ_INVOICE`, `QUICKBOOKS_QUERY_INVOICES` and `QUICKBOOKS_READ_CUSTOMER`. To correct an invoice, void it and create a new one, with the owner's approval.

## Watch out for

- Accounting dates decide the period. An invoice dated the wrong day lands in the wrong month. Confirm the date with the owner for anything backdated.
- A bill entered twice is double counted. Query for the vendor and the invoice number before you create one.
- The accountant's close depends on this data. Anything written here after close needs the accountant's say-so, not only the owner's.

## More actions (phase 2)

Confirmed on the Composio QuickBooks toolkit page. The toolkit has around 200 actions; these are the ones a business uses most. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Vendors | `QUICKBOOKS_CREATE_VENDOR`, `QUICKBOOKS_READ_VENDOR`, `QUICKBOOKS_QUERY_VENDORS` | Search before you create, as with customers. |
| Estimates (quotes) | `QUICKBOOKS_CREATE_ESTIMATE`, `QUICKBOOKS_SEND_ESTIMATE`, `QUICKBOOKS_QUERY_ESTIMATES`, `QUICKBOOKS_GET_ESTIMATE_PDF` | An estimate is a quote, not a bill. Sending it is ask-first. |
| Purchases and expenses | `QUICKBOOKS_CREATE_PURCHASE` | Records a direct expense, such as a card purchase. |
| Pay a bill | `QUICKBOOKS_CREATE_BILL_PAYMENT` | Ask first. Records money leaving the bank. |
| Undo a bill payment | `QUICKBOOKS_VOID_BILL_PAYMENT` | Ask first. |
| Journal entries | `QUICKBOOKS_CREATE_JOURNAL_ENTRY`, `QUICKBOOKS_GET_JOURNAL_ENTRY` | The accountant's tool. Ask first, and only with the accountant's instructions. |
| Deposits | `QUICKBOOKS_CREATE_DEPOSIT` | For cash or cheques banked together. |
| Time tracking | `QUICKBOOKS_CREATE_TIME_ACTIVITY` | For billable hours logged against a customer. |
| Sales receipts | `QUICKBOOKS_CREATE_SALES_RECEIPT`, `QUICKBOOKS_SEND_PAYMENT_RECEIPT` | For a sale paid at the time. |
| Chart of accounts | `QUICKBOOKS_CREATE_ACCOUNT`, `QUICKBOOKS_QUERY_ACCOUNTS` | Read the accounts before any entry that uses one. |
| Reports | `QUICKBOOKS_GET_REPORT_TRIAL_BALANCE`, `QUICKBOOKS_GET_REPORT_CASH_FLOW`, `QUICKBOOKS_GET_REPORT_AGED_PAYABLES`, `QUICKBOOKS_GET_REPORT_CUSTOMER_SALES`, `QUICKBOOKS_GET_REPORT_ITEM_SALES`, `QUICKBOOKS_GET_REPORT_ACCOUNT_LIST` | Read-only. Use the trial balance to check the books balance before a close. |
| Documents | `QUICKBOOKS_GET_INVOICE_PDF`, `QUICKBOOKS_GET_PAYMENT_PDF`, `QUICKBOOKS_UPLOAD_ATTACHMENT` | Attach the source document to the entry it supports. |
| Currency | `QUICKBOOKS_GET_COMPANY_CURRENCY`, `QUICKBOOKS_GET_EXCHANGE_RATE` | Check before recording a foreign-currency entry. |
| Delete an invoice | `QUICKBOOKS_DELETE_INVOICE` | Ask first. Prefer voiding, which keeps the number in the record. |
| Card charges | `QUICKBOOKS_CREATE_CHARGE`, `QUICKBOOKS_REFUND_CHARGE` | Moves money. Ask first, with the exact amount. |
