# Google Calendar actions

The exact Calendar actions, what each is for, and what to check first. Slugs are from the Composio Google Calendar toolkit.

## Read the calendar

| Job | Action | Notes |
| --- | --- | --- |
| What is on the calendar in a window | `GOOGLECALENDAR_EVENTS_LIST` | Set `timeMin` and `timeMax` in RFC3339 with the offset. Default calendar is primary. `singleEvents: true` expands recurring events, and you should use it for day views. |
| Search events by text | `GOOGLECALENDAR_FIND_EVENT` | Use for "when did we last meet Acme". Search `query` plus a time window. |
| One event | `GOOGLECALENDAR_EVENTS_GET` | Needs `event_id`. Read attendees and the description before you reply. |
| Recurring event instances | `GOOGLECALENDAR_EVENTS_INSTANCES` | Use for a single occurrence of a series. |
| Across all calendars | `GOOGLECALENDAR_EVENTS_LIST_ALL_CALENDARS` | Needs a time window of up to 400 days. Use for the owner's full picture. |
| Free time to offer a meeting | `GOOGLECALENDAR_FIND_FREE_SLOTS` | Pass the people's calendars and the window. Offer two or three slots, not twenty. |
| Raw busy blocks | `GOOGLECALENDAR_FREE_BUSY_QUERY` | When you need the exact busy intervals. |
| The current time in the owner's zone | `GOOGLECALENDAR_GET_CURRENT_DATE_TIME` | Call this before you schedule anything relative ("tomorrow at 10"). |
| Who is connected | `GOOGLECALENDAR_GET_CURRENT_USER` | Confirms whose calendar you are reading. |

## Create and change

| Job | Action | Notes |
| --- | --- | --- |
| New event | `GOOGLECALENDAR_CREATE_EVENT` | Set `summary`, `start_datetime`, `end_datetime` (or `start_date`/`end_date` for all-day), `timezone`, `attendees`. Add `create_meeting_room` for a video link. Use `send_updates` to decide whether attendees are emailed. |
| Change an event | `GOOGLECALENDAR_PATCH_EVENT` | Partial update. Pass only what changes. `attendees` replaces the whole list if given, so pass the full list. |
| Move to another calendar | `GOOGLECALENDAR_EVENTS_MOVE` | Moves an event between calendars. Read the schema for which event types it accepts. |
| Many events at once | `GOOGLECALENDAR_BATCH_EVENTS` | Use for rescheduling a block of visits in one go. Check the schema for the operation limit and error behaviour. |
| Calendar metadata | `GOOGLECALENDAR_GET_CALENDAR`, `GOOGLECALENDAR_PATCH_CALENDAR` | Use for the business's team calendars. |
| Add a calendar to the list | `GOOGLECALENDAR_CALENDAR_LIST_INSERT` | Makes a shared calendar visible. |

## Delete (gated)

`GOOGLECALENDAR_DELETE_EVENT` (use `send_updates` deliberately: attendees are notified), `GOOGLECALENDAR_CLEAR_CALENDAR` (deletes every event on a primary calendar, never run it for a business calendar without the owner's explicit instruction), `GOOGLECALENDAR_CALENDARS_DELETE`, `GOOGLECALENDAR_ACL_DELETE`. Permanent or sharing-changing. Ask first.

## Watch out for

- Times without an offset are read in the calendar's zone. Always pass `timezone`.
- Setting `attendees` on a patch replaces the list. Read the event first and send the full list.
- `GOOGLECALENDAR_DUPLICATE_CALENDAR` makes a calendar, not a copy of its events. Check its schema and output before using it for anything the owner expects to contain events.
- Workspace-only actions (buildings, resources, working location) fail on a personal account. Check the account type before you use them.
- A 401 means the owner's Google connection needs renewing. Share the connect link, do not retry.

## More actions (phase 2)

Confirmed on the Composio Google Calendar toolkit page. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Turn a sentence into an event | `GOOGLECALENDAR_QUICK_ADD` | "Lunch with Dana Friday 1pm". Fast, but read the result for the time and zone before you rely on it. |
| Take someone off an event | `GOOGLECALENDAR_REMOVE_ATTENDEE` | Use this, not a full attendee rewrite, so the rest of the guest list is untouched. |
| Edit an event | `GOOGLECALENDAR_UPDATE_EVENT` | Full update. Read the event first and send every field you want kept. |
| Make a calendar | `GOOGLECALENDAR_CREATE_CALENDAR` | For a new team or location calendar. |
| List calendars | `GOOGLECALENDAR_LIST_CALENDARS`, `GOOGLECALENDAR_CALENDAR_LIST_LIST` | Shows calendars the account can see, with their IDs. |
| Change how a calendar shows | `GOOGLECALENDAR_CALENDAR_LIST_PATCH` | Colour and visibility for a calendar in the list. |
| Read sharing | `GOOGLECALENDAR_ACL_LIST`, `GOOGLECALENDAR_ACL_GET` | Check who can see a calendar before you change sharing. |
| Share a calendar | `GOOGLECALENDAR_ACL_INSERT` | Ask first. Gives someone access to the owner's calendar. |
| Colour and settings | `GOOGLECALENDAR_COLORS_GET`, `GOOGLECALENDAR_SETTINGS_LIST` | Read for the calendar's time zone and default settings. |
| Import events | `GOOGLECALENDAR_EVENTS_IMPORT` | For moving events in from an export. Ask before a large import. |
| Sync a calendar | `GOOGLECALENDAR_SYNC_EVENTS` | Pulls changes since the last sync. Use for "what changed since this morning". |

Calendar triggers (for example new or updated events, event starting soon) exist in the toolkit. They are for watching a calendar, not for changing it, and are not set up by this reference.
