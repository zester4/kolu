# Asana actions

The Asana actions for tasks, subtasks, projects, sections, comments and status updates. Slugs are from the Composio Asana toolkit. Asana is the team's work board: a task here should always have an owner, a due date and a project it belongs to.

## Find work

| Job | Action | Notes |
| --- | --- | --- |
| Search across the workspace | `ASANA_SEARCH_TASKS_IN_WORKSPACE` | Use for "is there already a task for this". Search before you create. |
| Tasks in a project | `ASANA_GET_TASKS_FROM_A_PROJECT` | Use for a project board view. |
| Tasks in a section | `ASANA_GET_TASKS_FROM_SECTION` | For a column such as "This week". |
| One task | `ASANA_GET_A_TASK` | Read the description, assignee and due date before you change it. |
| Many tasks by ID | `ASANA_GET_MULTIPLE_TASKS` | One call for a list you already have. |
| Subtasks | `ASANA_GET_TASK_SUBTASKS` | Read before you mark a parent done. |
| History | `ASANA_GET_STORIES_FOR_TASK` | Comments and changes on a task. Read before you reply to a question on it. |
| Project status | `ASANA_GET_A_PROJECT`, `ASANA_GET_PROJECT_STATUS_UPDATES` | Read the latest status before you post a new one. |
| People | `ASANA_GET_CURRENT_USER`, `ASANA_GET_MULTIPLE_USERS` | Confirm who the assignee is. |

## Create and change

| Job | Action | Notes |
| --- | --- | --- |
| New task | `ASANA_CREATE_A_TASK` | Give a name, a project, an assignee and a due date. A task with no owner gets lost. |
| Change a task | `ASANA_UPDATE_A_TASK` | Partial update: name, due date, assignee, completed state. |
| Subtask | `ASANA_CREATE_SUBTASK` | For breaking a job into steps. |
| Move under a parent | `ASANA_SET_PARENT_FOR_TASK` | This is the correct action name, not `ASANA_SET_TASK_PARENT`. |
| Duplicate | `ASANA_DUPLICATE_TASK` | Use for a repeatable job: a standard install checklist. |
| Put in a section | `ASANA_ADD_TASK_TO_SECTION` | Moves a task to a column. |
| Tags and followers | `ASANA_ADD_TAG_TO_TASK`, `ASANA_ADD_FOLLOWERS_TO_TASK` | Followers are how the owner sees a task they did not create. |
| Dependencies | `ASANA_ADD_TASK_DEPENDENCIES` | When one job cannot start until another finishes. |
| Comment | `ASANA_CREATE_TASK_COMMENT` | Use to record a decision or a customer reply on the task. |
| Attach a file | `ASANA_CREATE_ATTACHMENT_FOR_TASK` | Attach the quote or the photo to the task, not just a link in a comment. |

## Projects

| Job | Action | Notes |
| --- | --- | --- |
| New project | `ASANA_CREATE_A_PROJECT` | Use for a new job or a new customer account. |
| Sections | `ASANA_CREATE_SECTION_IN_PROJECT` | Standard columns: To do, Doing, Waiting, Done. |
| Status update | `ASANA_CREATE_PROJECT_STATUS_UPDATE` | Write one short status with the date, what changed, and what is next. |

## Delete (gated)

`ASANA_DELETE_TASK` removes the task permanently. Prefer completing it or moving it to a "Cancelled" section. Ask before deleting.

## Watch out for

- The assignee and the project are what make a task visible. A task without them is in a limbo that nobody checks.
- Due dates in Asana are dates. A "3pm" request goes in the task description, not the due time.
- Search before you create. Two tasks for the same job is the most common Asana mess.

## More actions (phase 2)

Confirmed on the Composio Asana toolkit page. The toolkit has over 200 actions; these are the ones a business uses most. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Current user and workspace | `ASANA_GET_USER`, `ASANA_GET_WORKSPACE`, `ASANA_GET_USERS_FOR_WORKSPACE` | Confirm the workspace and the people in it. |
| Find a project | `ASANA_SEARCH_PROJECTS_FOR_WORKSPACE`, `ASANA_GET_WORKSPACE_PROJECTS` | Search before you create a project for a job that may exist. |
| Projects for a task | `ASANA_GET_PROJECTS_FOR_TASK`, `ASANA_ADD_PROJECT_FOR_TASK`, `ASANA_REMOVE_PROJECT_FROM_TASK` | A task can sit in more than one project. |
| Update a project | `ASANA_UPDATE_PROJECT`, `ASANA_DUPLICATE_PROJECT` | Duplicate a project as a template for a repeat job. |
| Sections | `ASANA_GET_SECTIONS_IN_PROJECT`, `ASANA_UPDATE_SECTION`, `ASANA_INSERT_SECTION_FOR_PROJECT` | Read the columns before you move a task. |
| Tags | `ASANA_CREATE_TAG`, `ASANA_GET_TAGS_FOR_TASK`, `ASANA_REMOVE_TAG_FROM_TASK`, `ASANA_GET_TASKS_FOR_TAG` | Tags for cross-project views such as "Urgent". |
| Followers | `ASANA_REMOVE_FOLLOWER_FROM_TASK`, `ASANA_REMOVE_FOLLOWERS_FOR_PROJECT` | Remove a follower who no longer needs updates. |
| Dependencies | `ASANA_LIST_TASK_DEPENDENCIES`, `ASANA_REMOVE_TASK_DEPENDENCIES` | Read blockers before you move a dependent task. |
| Attachments | `ASANA_GET_TASK_ATTACHMENTS`, `ASANA_GET_ATTACHMENT`, `ASANA_DELETE_ATTACHMENT` | Delete is ask-first. |
| Find a task by custom ID | `ASANA_GET_TASK_FOR_CUSTOM_ID` | When the business uses its own job number. |
| Custom fields | `ASANA_GET_CUSTOM_FIELD`, `ASANA_GET_CUSTOM_FIELDS_FOR_WORKSPACE` | Read the fields before you set one. |
| Templates | `ASANA_GET_PROJECT_TEMPLATES`, `ASANA_INSTANTIATE_PROJECT_TEMPLATE`, `ASANA_SAVE_PROJECT_AS_TEMPLATE` | Use a standard job template to start a project. |
| Project brief | `ASANA_CREATE_PROJECT_BRIEF`, `ASANA_GET_PROJECT_BRIEF`, `ASANA_UPDATE_PROJECT_BRIEF` | The project's written scope; read before you change the work. |
| Time tracking | `ASANA_CREATE_TIME_TRACKING_ENTRY`, `ASANA_GET_TIME_TRACKING_ENTRIES_FOR_TASK` | For logging hours against a task. |
| Team membership | `ASANA_GET_USERS_FOR_TEAM`, `ASANA_ADD_USER_TO_TEAM`, `ASANA_REMOVE_USER_FOR_TEAM` | Adding or removing people changes what they can see. Ask first. |
| Delete a task or project | `ASANA_DELETE_PROJECT`, `ASANA_DELETE_SECTION` | Ask first. Removes the work, not just the view of it. |
