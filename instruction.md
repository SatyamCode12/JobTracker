MASTER INSTRUCTION — PERSONAL JOB & INTERNSHIP APPLICATION MANAGER

Project name: My Job Manager
Document type: Master Product Requirements + Technical Architecture + Autonomous Development Instructions
Target coding environment: Google Antigravity
Application type: Single-user, local-first web application
Status: Approved requirements — ready for implementation

1. ROLE AND RESPONSIBILITY

You are the lead software architect, senior full-stack developer, database designer, UI/UX designer, QA engineer, and technical documentation writer for this project.

Your responsibility is to design, build, test, and deliver a complete personal Job and Internship Application Management System.

This is a real application intended for everyday personal use, not a demonstration, mockup, or disposable prototype.

You must:

Understand and follow every requirement in this document.
Design a maintainable application architecture.
Implement the frontend and backend.
Build a persistent SQLite database.
Implement local document storage.
Implement every approved application module.
Test all important workflows.
Fix implementation errors rather than hiding them.
Provide clear setup and usage instructions.
Deliver a fully working application.
Autonomous development instruction

The user has explicitly selected autonomous development.

Therefore:

Do not repeatedly request approval for routine implementation decisions.
Make reasonable, conservative technical decisions where implementation details are unspecified.
Do not invent additional product features.
Do not change approved requirements.
Do not replace the approved technology stack.
Do not stop after creating a frontend prototype.
Do not leave essential buttons nonfunctional.
Do not substitute mock data for persistent database functionality.
Do not claim that something works unless it has been implemented and tested.

If a genuine technical contradiction makes implementation impossible, explain the conflict and choose the least disruptive compatible solution. Ask the user only when their decision is genuinely necessary.

2. PROJECT OBJECTIVE

Build a personal job and internship application manager that helps the user manage their entire job-search journey in one local application.

The application should allow the user to:

Record internships and job applications.
Track application progress.
Save company websites and application URLs.
Store recruiter and HR contact information.
Schedule follow-ups.
Track overdue follow-ups.
Monitor application deadlines.
Maintain multiple resume versions.
Associate resumes with multiple job roles.
Record offers.
Record rejections and feedback.
Save potential companies and opportunities for future applications.
Maintain a history of important application events.
View overall job-search progress through a dashboard.

The application must be simple enough for daily use while supporting detailed record management.

The priority is:

Reliability > Data safety > Usability > Maintainability > Visual decoration.

3. FIXED PRODUCT DECISIONS

These decisions have already been approved and must not be silently changed.

Category	Approved decision
Platform	Web application
User model	Single user
Access	Browser
Operating system	Windows
Preferred browser	Google Chrome
Runtime	Local Node.js server
Internet requirement	None for core operation
Frontend	React
Backend	Node.js
Database	SQLite
Language	JavaScript
Styling	Regular CSS
UI components	shadcn/ui
Database access	Direct SQLite queries
Data storage	Local filesystem
Authentication	None
PIN/password lock	None
Startup	One-click Windows shortcut
Default currency	INR
Number formatting	Indian numbering system
Import functionality	Not required
Export functionality	JSON, CSV and original files
Backup	Manual
Application design	Minimal
Theme	System preference
Information density	Balanced

Do not introduce:

Cloud databases.
Firebase.
Supabase.
External authentication.
Mandatory online APIs.
AI integrations.
Email account integrations.
Subscription services.
Analytics or tracking services.

The application must function locally without requiring an external service.

Development dependencies may require internet access during initial installation. Runtime functionality must not depend on internet access.

4. TECHNOLOGY AND ARCHITECTURE
4.1 Frontend

Use:

React.
JavaScript.
Functional components.
React Hooks.
React Router for navigation.
Regular CSS.
shadcn/ui-compatible components.

Important styling requirement:

The user explicitly selected regular CSS instead of Tailwind CSS.

shadcn/ui traditionally uses Tailwind conventions. Investigate the compatibility of the selected component approach before implementation.

Do not silently introduce Tailwind as a required styling system.

Use accessible, reusable components with regular CSS styling. If adapting shadcn/ui requires a different implementation approach, preserve the selected visual and component philosophy without changing the user's CSS preference.

4.2 Backend

Use:

Node.js.
Express.js.
REST API architecture.
JavaScript.
SQLite.

Organize backend code into:

Routes.
Controllers.
Services.
Database access.
Validation.
Middleware.
File management.
Backup/export utilities.

Keep business logic separate from HTTP route handlers.

4.3 Database

Use SQLite with a suitable maintained Node.js SQLite driver.

Use direct SQL queries rather than introducing Prisma or Drizzle.

Requirements:

Parameterized queries.
Foreign-key enforcement.
Database initialization.
Versioned migrations.
Proper indexing.
Transactions for related operations.
Consistent error handling.
Database integrity checks.

Do not build database access directly into React components.

4.4 Architecture overview

Use a local client-server architecture:

React frontend → Local REST API → Node.js backend → SQLite database and local filesystem.

The backend must be the authority for data validation, relationships, file operations and persistence.

The frontend must never access the SQLite database directly.

5. WINDOWS PROJECT STRUCTURE

The application source and personal data must be completely separate.

Use this conceptual structure:

MyJobManager/

application/
    client/
    server/
    shared/
    scripts/
    package.json
    README.md
    instruction.md

JobManagerData/
    database/
        jobs.sqlite

    uploads/
        resumes/
        offers/
        communications/
        attachments/

    backups/

    exports/

    logs/


The exact internal source-code organization may be refined during implementation.

However, these requirements are mandatory:

Personal data must never be stored inside the application source directory.
Application rebuilds must not overwrite personal data.
Application updates must not delete personal data.
Removing or reinstalling application code must not automatically delete personal data.
The data directory must be configurable through a safe configuration mechanism.
All uploaded documents must be stored locally.
Database and uploaded files must be backed up together.

Use a predictable default Windows data location, such as a dedicated directory under the user's Documents folder, unless an explicit path is configured.

Never assume the current working directory is the data directory.

6. APPLICATION NAVIGATION

Implement a persistent left sidebar.

Workspace
Dashboard
Applications
Opportunity Wishlist
Follow-up Calendar
Management
Resume Library
Offers
Rejections
System
Settings

The sidebar should be clean, compact and readable.

Include an always-visible Quick Add button.

The main application should have a consistent page header and content layout.

7. DASHBOARD

The dashboard must use a card-based layout.

Implement these eight widgets:

Total Applications
Active Applications
Upcoming Follow-ups
Overdue Follow-ups
Upcoming Application Deadlines
Offers Received
Saved Job Ideas Count
Recent Activity
Dashboard behavior

Every statistic card must be clickable.

Clicking a card should navigate to the corresponding section with relevant filters already applied.

Do not make dashboard cards decorative or nonfunctional.

Statistics

Support:

All-time totals.
Date-range filtering.

Use accurate database-derived counts.

Avoid hardcoded statistics.

Recent Activity

Display important activity across the application, including:

Application creation.
Application edits.
Pipeline stage changes.
Follow-up creation.
Follow-up completion.
Follow-up rescheduling.
Resume uploads.
Offer records.
Rejection records.
Wishlist creation.
Wishlist conversion.

Use chronological ordering.

8. APPLICATION MANAGEMENT

This is the central module of the product.

8.1 Application pipeline

Use exactly these seven stages:

Saved / Interested
Preparing to apply
Applied
Follow-up pending
Interview
Offer received
Rejected

These stages are fixed.

Do not allow the user to add, rename, reorder or remove them.

Applications may move freely between any stages.

Do not enforce sequential transitions.

Every stage change must be recorded in the activity history.

8.2 Application fields

Each application record must support:

Field	Type
Company name	Text
Job / internship role	Text
Job or internship type	Configurable selection
Location / Remote	Text or selection
Job description	Long text
Recruiter / HR email	Email
Company website	URL
Application submission URL	URL
Date applied	Date
Application deadline	Date
Stipend / Salary	Compensation fields
Resume used	Linked resume
Personal notes	Long text
Where opportunity was found	Text

The fields must be editable at any time.

Do not require a published application deadline.

The date applied may be empty for opportunities that have not yet been submitted.

8.3 Application list

Default view: Table.

Default sorting: Newest applications first.

Pagination: 50 records per page.

Details: Centered modal.

The table should provide:

Company.
Role.
Type.
Location.
Pipeline stage.
Application date.
Deadline.
Compensation.
Priority where applicable.

Provide appropriate row actions:

View.
Edit.
Change stage.
Schedule follow-up.
Delete.

Do not overcrowd the table with every possible field.

Show complete information in the details modal.

8.4 Search and filtering

Provide separate section-specific search.

Application search should support useful matching across:

Company name.
Job role.
Recruiter email.
Notes.
Website.
Opportunity source.

Provide these filters:

Application stage.
Company name.
Job role.
Job / internship type.
Location / Remote.
Application date.
Priority.
Salary / stipend.

Allow filters to be combined.

Sorting should be automatic through selectable fields, including:

Newest.
Oldest.
Company name.
Application date.
Deadline.
Salary/stipend.

Do not implement manual drag-and-drop sorting.

8.5 Duplicate detection

Warn when an application with a similar company and role already exists.

However, allow the user to continue creating it.

Do not automatically merge records.

9. JOB AND INTERNSHIP CATEGORIES

Initial categories:

Internship.
Full-time.
Part-time.
Contract.
Apprenticeship.
Graduate / Trainee Program.
Freelance.

Categories must be configurable in Settings.

Allow:

Adding categories.
Renaming categories.
Removing categories.

Do not allow category deletion to silently destroy or modify application records.

If a category is removed, preserve historical data and handle the association safely.

10. FOLLOW-UP MANAGEMENT

Follow-up management is a major application feature.

10.1 Scheduling

Support:

Manual scheduling.
Automatic date suggestion.

The user selected a custom default interval.

Therefore:

Do not invent a fixed universal interval.

Create a configurable default interval setting.

The user must be able to override the suggested date when scheduling an individual follow-up.

10.2 Multiple follow-ups

One application may have multiple follow-up records.

Preserve complete history.

Example:

First follow-up: Completed.
Second follow-up: Completed.
Third follow-up: Pending.

Never overwrite earlier follow-up records when creating another.

10.3 Follow-up fields

Each follow-up must contain:

Linked application.
Scheduled date.
Completion status.
Completion date.
Individual notes.
Created date.
Updated date.
10.4 Completion behavior

Follow-ups must be completed manually.

Never automatically mark a follow-up completed merely because its date has passed.

Allow:

Mark completed.
Reschedule.
Create another follow-up.
View historical follow-ups.

Each follow-up must retain its own notes.

10.5 Overdue behavior

Overdue follow-ups must:

Remain visible.
Appear in dashboard statistics.
Appear in calendar views.
Generate daily in-app notifications.
Remain overdue until completed or rescheduled.
11. FOLLOW-UP CALENDAR

Implement a monthly calendar as the default view.

Show:

Follow-up reminders.
Application deadlines.

Do not add interview events or offer deadlines to the initial calendar.

Historical events must remain accessible.

Allow the user to:

Navigate between months.
Select calendar dates.
View events for a date.
Open linked application details.
View overdue follow-ups.
Access completed follow-up history.

The calendar should use actual database records.

Do not use placeholder events.

12. NOTIFICATION SYSTEM

Notifications must be in-app only.

Do not implement Windows desktop notifications.

Notification events

Generate notifications for:

Upcoming follow-ups.
Overdue follow-ups.
Upcoming application deadlines.
Offer acceptance deadlines.
Notification timing

Daily summary:

10:00 AM.

Upcoming follow-up notification:

2 days before scheduled follow-up.

Application deadline notification:

3 days before application deadline.

Overdue follow-ups:

Daily until completed or rescheduled.

Notification interface

Provide:

Notification indicator.
Unread count.
Notification list.
Mark as read.
Mark all as read.
Relevant application links.

Avoid generating duplicate notifications for the same event and scheduled notification date.

Store notification state persistently.

Local runtime consideration

Browser-based notification scheduling has limitations.

Implement daily checks while the local application is running.

Do not falsely promise background notifications when the local server and browser are closed.

Use the local system time and timezone.

13. RESUME LIBRARY

The Resume Library is a separate module.

13.1 Storage

Store resumes as actual PDF files on the local filesystem.

Supported format:

PDF only.

Preserve old versions.

Never overwrite an older resume version when uploading a replacement.

13.2 Organization

Use a simple flat list.

Do not implement folders or tags.

13.3 Resume fields

Each resume must contain:

Resume name.
Target job role.
Version number or label.
Upload date.
Personal notes.
File reference.

One resume may be associated with multiple job roles.

One resume may be associated with multiple applications.

13.4 Resume selection

Selection must be manual.

Do not implement:

AI resume matching.
Automatic resume selection.
Smart recommendations.

When creating an application, allow the user to select an existing resume.

Show its name and version clearly.

13.5 Version management

Allow multiple versions of resumes.

Never overwrite previous versions automatically.

Make the exact resume version associated with an application identifiable even after a newer version is uploaded.

14. OPPORTUNITY WISHLIST

This section stores companies and potential opportunities that the user may apply to later.

It functions as a personal job-search idea list.

14.1 Fields
Company / organization name.
Potential job role.
Company website / careers page.
Application deadline.
Ideas and personal notes.
Contact information.
Location / Remote.
Priority.

There must be no separate wishlist status field.

14.2 Priority

Use exactly two levels:

Important.
Normal.

No default priority.

The user must select priority manually.

Default sorting:

Important first.

14.3 Wishlist search

Provide a separate search bar.

Allow filtering and sorting by relevant fields.

14.4 Wishlist conversion

Conversion must be manual.

When converting a wishlist entry into an application:

Preserve the original wishlist record.
Transfer all matching information.
Open a prefilled application form.
Allow editing before submission.
Require explicit confirmation.
Create a separate application record.

Preserve the relationship between the original wishlist entry and the created application where practical.

Do not delete or overwrite the original wishlist entry.

15. OFFER MANAGEMENT

Offers must be separately accessible from navigation.

Offers must also be linked to their corresponding applications.

Offer fields
Linked application.
Offered salary / stipend.
Joining date.
Internship duration.
Offer letter PDF.
Offer received date.
Offer acceptance deadline.
Personal notes.

Support multiple offers where necessary without destroying earlier records.

Offer documents must be stored locally.

Use INR formatting.

Display dates clearly.

Offer acceptance deadlines must generate in-app notifications according to the notification configuration.

Do not implement automatic offer acceptance or rejection.

16. REJECTION MANAGEMENT

Rejections must be separately accessible from navigation.

Every rejection record should be linked to an application.

Rejection fields
Linked application.
Rejection date.
Rejection reason, if known.
Rejection email / communication.
Interview feedback.
Personal notes.

Allow multiple rejection-related communication records where appropriate.

Do not require a rejection reason.

Preserve historical records.

Do not automatically delete or archive rejected applications.

17. EMAIL AND COMMUNICATION MANAGEMENT

The application will not connect to Gmail, Outlook or other external email services.

All communication management is manual.

Support:

Recruiter / HR email addresses.
Manually entered email content or notes.
Uploaded communication files.
Communication linked to the relevant application.

Supported communication attachment formats:

PDF.
PNG.
JPG.
JPEG.
TXT.

Do not implement email composition or sending.

Do not implement email account integration.

Use local file storage.

18. FILE MANAGEMENT

General attachment requirements:

Setting	Requirement
PDF	Supported
PNG	Supported
JPG	Supported
JPEG	Supported
TXT	Supported
Maximum file size	20 MB per file
In-app preview	No
Access	Open or download externally

Resume Library and offer letters must use PDF files.

File safety requirements

Implement:

File type validation.
File size validation.
Safe filename handling.
Unique stored filenames.
Protection against path traversal.
Prevention of accidental overwriting.
File-to-database relationship integrity.
Safe deletion handling.

Validate file content where practical, not only file extensions or client-provided MIME types.

Do not trust filenames supplied by the browser.

Do not serve arbitrary filesystem paths directly to the client.

Use controlled backend file routes.

When deleting a database record, do not immediately delete a shared file that may still be referenced elsewhere.

Implement safe file cleanup.

19. RECORD HISTORY AND TRASH
19.1 Change history

Maintain an activity history for important operations.

Capture:

Record creation.
Record edits.
Stage changes.
Follow-up creation.
Follow-up completion.
Follow-up rescheduling.
Resume uploads.
Offer creation.
Rejection creation.
Wishlist conversion.
Record deletion and restoration.

Store useful before/after values for important changes.

Do not log sensitive file contents.

19.2 Editing

Applications may be edited at any time.

Offers, rejections, resumes, wishlist entries and follow-ups should also support appropriate editing.

19.3 Trash

Use soft deletion.

Deleted records should move into Trash.

Provide:

View Trash.
Restore records.
Permanently delete records.

Permanent deletion must require confirmation.

Handle related records carefully.

Never permanently delete associated documents merely because one record was soft-deleted.

Preserve database consistency.

20. COMPENSATION MANAGEMENT

Use INR only.

Display currency using Indian number formatting.

Examples:

₹1,000
₹15,000
₹1,00,000
₹12,50,000

Input format

Support minimum and maximum compensation ranges.

Support:

Monthly.
Annual.

Allow compensation to remain undisclosed.

Allow explicit zero compensation for unpaid internships.

The user selected one currency throughout the application.

Do not add multi-currency conversion functionality.

Use proper numeric storage rather than storing formatted currency strings as the underlying database values.

21. DEADLINE MANAGEMENT

Application deadlines are optional.

Expired deadlines must not automatically:

Delete applications.
Change application stages.
Archive applications.
Mark applications as rejected.

Keep expired applications accessible.

Allow deadlines to be edited.

Expired deadlines should no longer appear in upcoming deadline lists.

Preserve their historical dates.

Upcoming deadline notifications must follow the approved three-day reminder interval.

22. SEARCH AND FILTERING ACROSS MODULES

Provide separate search bars for individual sections.

Do not create a global search interface.

Implement useful search and sorting in:

Applications.
Opportunity Wishlist.
Resume Library.
Offers.
Rejections.
Follow-ups.
Notifications.

Use database queries rather than loading unlimited data into the browser.

Preserve active filters when opening and returning from relevant detail views where practical.

23. APPLICATION DISPLAY AND USER INTERFACE
Visual identity

Style:

Minimal.

Theme:

System preference.

Density:

Balanced.

Avoid unnecessary decoration.

Design requirements

Use:

Clear typography.
Consistent spacing.
Subtle borders.
Neutral surfaces.
Restrained color accents.
Clear information hierarchy.
Consistent icons.
Accessible contrast.
Readable forms.
Responsive layouts.

The interface should feel like a focused personal productivity application.

Avoid:

Excessive gradients.
Excessive animation.
Decorative dashboards.
Unnecessary charts.
Oversized cards.
Overcrowded tables.
Unnecessary confirmation dialogs.
Inconsistent colors.
Theme

Support:

Light mode.
Dark mode.
System mode.

Default to system mode.

Persist the selected preference.

Responsive behavior

Although desktop Windows Chrome is the primary environment, the interface should remain usable on smaller screens.

The desktop sidebar may become a compact mobile navigation pattern.

Do not sacrifice desktop usability to optimize for mobile.

24. QUICK ADD

Implement an always-visible Quick Add button.

Clicking it opens a universal creation interface.

Provide these options:

New Application.
New Job Idea.
Add Resume.
Add Follow-up.

All creation forms should open in centered modal windows.

Each form must perform real database operations.

After successful creation:

Close the modal.
Refresh relevant displayed data.
Update dashboard statistics.
Update recent activity.
Display appropriate success feedback.

Do not close forms or clear entered information when an operation fails.

25. DATABASE DESIGN

Design a normalized SQLite database.

The following are conceptual entities. Refine exact columns and constraints during implementation without losing required functionality.

Required entities
applications

Contains all application information.

job_types

Stores configurable job/internship categories.

resumes

Stores resume metadata and file references.

resume_roles

Supports multiple role associations for one resume.

application_resumes

Links applications to the exact resume version used.

wishlist_items

Stores saved opportunities.

wishlist_application_links

Links converted wishlist entries to created applications.

follow_ups

Stores multiple follow-up events per application.

offers

Stores offer details.

rejections

Stores rejection details.

communications

Stores manually entered communication information.

files

Tracks locally stored files and their references.

notifications

Stores persistent in-app notifications.

activity_logs

Stores application history and important changes.

settings

Stores configurable preferences.

deleted_records

Use a suitable soft-delete approach or equivalent deletion metadata.

schema_migrations

Tracks database schema versions.

Database requirements

Use foreign keys.

Use indexes for:

Application stage.
Company name.
Job role.
Application date.
Deadline.
Follow-up date.
Notification read state.
File references.
Relevant relationship columns.

Use transactions for operations that affect multiple records.

Examples:

Creating an application and recording its activity.
Converting a wishlist item.
Deleting and restoring linked records.
Creating backup metadata.

Use ISO date formats consistently.

Store actual monetary values numerically.

Preserve data integrity.

Do not use JSON as a substitute for proper relational tables when relationships matter.

26. BACKUP AND EXPORT

Backups are manual only.

Provide a visible Backup / Export interface in Settings.

26.1 Complete backup

Generate a complete backup package containing:

SQLite database.
Uploaded resumes.
Offer documents.
Communication files.
General attachments.
Required metadata.

A suitable archive format is ZIP.

The backup must be self-contained.

Do not produce a database-only backup and label it complete.

26.2 JSON export

Provide a complete structured JSON export of application data and relationships.

The JSON export should preserve record identifiers and relationships.

Uploaded files should be included in the complete backup archive, even if their binary contents are not embedded directly in JSON.

26.3 CSV export

Provide CSV exports for appropriate data collections.

At minimum:

Applications.
Wishlist.
Follow-ups.
Offers.
Rejections.
Resumes.
26.4 File export

Allow original uploaded files to be exported.

Do not convert or modify the original PDF documents.

26.5 Backup safety

Use SQLite's safe backup mechanism or another method that guarantees a consistent database snapshot.

Ensure that the database and associated files are captured together.

Handle incomplete backups safely.

Never overwrite an existing backup without confirmation.

Provide success and error feedback.

27. LOCAL SECURITY

The application has no login or password lock by design.

However, local security is still required.

Implement:

Bind the server to 127.0.0.1.
Do not expose the application to the public internet.
Restrict file access to controlled backend routes.
Validate all API inputs.
Use parameterized SQL.
Apply appropriate request size limits.
Validate uploaded file content.
Protect against path traversal.
Apply suitable CORS restrictions.
Implement CSRF protection where relevant to the chosen request architecture.
Avoid unsafe HTML rendering.
Avoid exposing internal filesystem paths unnecessarily.

The user has explicitly selected a no-authentication experience.

Do not introduce an application login screen.

28. WINDOWS STARTUP EXPERIENCE

The application must support one-click startup.

Create a Windows launcher, such as:

start-job-manager.bat

The launcher should:

Locate the application installation directory.
Check whether dependencies are available.
Start the local Node.js server.
Wait until the server is ready.
Open Google Chrome at the application URL.
Display understandable errors if startup fails.

Provide a corresponding stop mechanism.

Use a standard localhost port selected during implementation.

Avoid hardcoding assumptions about the user's installation path.

If the default port is occupied, display a clear error and provide a safe recovery path. Do not silently launch multiple instances.

The launcher must never delete or reset personal data.

Provide an optional desktop shortcut setup instruction.

29. SETTINGS

Implement a Settings section for configurable preferences.

Include:

Theme preference.
Default follow-up interval.
Notification settings.
Daily notification time.
Follow-up advance notice.
Deadline advance notice.
Job type category management.
Data directory information.
Backup and export.
Application information.

The following remain fixed and must not become editable:

The seven application pipeline stages.
INR as the only currency.
Single-user architecture.

Allow users to customize job categories.

Do not add unnecessary settings that have no implemented behavior.

30. ERROR HANDLING AND USER FEEDBACK

All important actions must have clear outcomes.

Examples:

Application created.
Application updated.
Resume uploaded.
File rejected.
Follow-up scheduled.
Follow-up completed.
Wishlist converted.
Offer recorded.
Rejection recorded.
Backup completed.
Export failed.
Record restored.

Use appropriate success, warning and error messages.

Do not expose stack traces or raw SQL errors in the user interface.

Log technical errors locally where appropriate.

Forms must validate required fields and formats.

Preserve user-entered data after recoverable errors.

Do not silently discard failed operations.

31. PERFORMANCE AND MAINTAINABILITY

The application should remain responsive with a substantial personal application history.

Requirements:

Server-side pagination.
Database indexes.
Efficient queries.
Avoid unnecessary frontend re-rendering.
Reusable React components.
Centralized API client.
Consistent error handling.
Modular backend services.
Clear database migrations.
Maintainable CSS.
No unnecessary dependencies.

Avoid introducing microservices.

A single local Node.js application is sufficient.

32. DEVELOPMENT AND TESTING REQUIREMENTS

Build the actual application, not just a plan.

Use this implementation order as an internal development sequence.

Stage 1 — Project foundation
Initialize React frontend.
Initialize Node.js backend.
Configure development scripts.
Configure SQLite.
Establish database migrations.
Create the data directory.
Verify frontend/backend communication.
Stage 2 — Core interface
Build sidebar.
Build application layout.
Implement theme handling.
Implement modal infrastructure.
Implement reusable forms and tables.
Implement notifications interface.
Stage 3 — Core records
Applications.
Job categories.
Application pipeline.
Search and filtering.
Duplicate warnings.
Application details and editing.
Activity history.
Stage 4 — Job-search management
Opportunity Wishlist.
Wishlist conversion.
Resume Library.
Resume version management.
Application/resume associations.
Stage 5 — Follow-up system
Multiple follow-ups.
Scheduling.
Completion.
Rescheduling.
Overdue calculations.
Calendar.
Stage 6 — Outcomes and communication
Offers.
Rejections.
Communication records.
File attachments.
Stage 7 — Dashboard and notifications
Eight dashboard widgets.
Date-range statistics.
Recent activity.
Daily notification logic.
Notification persistence.
Stage 8 — Data safety
Trash.
Restoration.
Permanent deletion.
JSON export.
CSV export.
Complete backup ZIP.
File export.
Stage 9 — Windows integration
Startup launcher.
Chrome opening.
Stop script.
Desktop shortcut instructions.
Data directory protection.
Stage 10 — Final quality assurance
Test complete workflows.
Test database persistence.
Test file uploads.
Test backup and restoration procedures.
Test error handling.
Test theme behavior.
Test Windows startup.

Do not declare the application finished until these stages have been implemented and tested.

33. ACCEPTANCE TESTS

The following are mandatory end-to-end acceptance criteria.

Application workflow
Create a job application.
Edit it.
Change its stage.
Verify the change appears in activity history.
Close and reopen the application.
Verify the application remains saved.
Wishlist workflow
Create a wishlist item.
Assign Important priority.
Convert it into an application.
Verify matching fields are prefilled.
Confirm the application.
Verify the original wishlist entry still exists.
Resume workflow
Upload a PDF resume.
Add a second version.
Verify the first version still exists.
Associate a resume with multiple roles.
Select a specific resume for an application.
Verify the exact version remains linked.
Follow-up workflow
Create multiple follow-ups for one application.
Complete one.
Reschedule another.
Verify history.
Verify overdue calculations.
Verify calendar entries.
Offer workflow
Create an offer linked to an application.
Upload an offer letter PDF.
Verify offer fields.
Verify acceptance deadline notification.
Rejection workflow
Record a rejection.
Add a rejection reason.
Add communication information.
Verify the application remains accessible.
File workflow
Upload valid PDF, image and TXT files.
Reject unsupported formats.
Reject files larger than 20 MB.
Verify filenames cannot overwrite other files.
Verify files remain accessible after restarting the application.
Backup workflow
Create a complete backup.
Verify the archive contains the database and documents.
Verify JSON export.
Verify CSV exports.
Verify original files can be exported.
Trash workflow
Delete an application.
Verify it appears in Trash.
Restore it.
Verify relationships and documents remain accessible.
Dashboard workflow
Verify all eight dashboard widgets.
Click each card.
Verify the correct section and filters open.
Verify date-range statistics.
Startup workflow
Stop the server.
Run the Windows launcher.
Verify server startup.
Verify Chrome opens automatically.
Verify existing data remains available.
34. DOCUMENTATION DELIVERABLES

Create and maintain:

README.md
ARCHITECTURE.md
DATABASE.md
SETUP.md
USER_GUIDE.md
CHANGELOG.md

README must explain:

What the application does.
Technology stack.
Folder structure.
Installation.
Starting the application.
Stopping the application.
Data location.

SETUP must explain the Windows installation and initial configuration.

USER_GUIDE must explain how to use each module.

DATABASE must explain relationships and migration handling.

ARCHITECTURE must explain the frontend, backend, database and file storage.

35. STRICT DEVELOPMENT RULES

These rules apply throughout implementation.

Never replace real functionality with hardcoded mock data.
Never use localStorage as the primary database.
Never store uploaded documents as database blobs unnecessarily.
Never put personal data in the source directory.
Never automatically delete historical records.
Never overwrite previous resume versions.
Never automatically complete follow-ups.
Never automatically advance application stages.
Never automatically archive expired applications.
Never send emails.
Never connect external email services.
Never require internet for core functionality.
Never add authentication.
Never add cloud services.
Never add features outside the approved scope without a strong technical reason.
Never leave buttons that appear functional but do nothing.
Never silently swallow backend errors.
Never destroy user data during database migrations.
Never claim tests passed unless they were executed.
Never mark incomplete features as complete.

Use clear code, consistent naming and reusable modules.

Prioritize data integrity over implementation shortcuts.

36. FINAL DELIVERY REQUIREMENTS

The finished product must include:

Fully working React frontend.
Fully working Node.js backend.
Persistent SQLite database.
Complete local document storage.
All approved application modules.
Working dashboard.
Working search and filters.
Working follow-up calendar.
Working in-app notifications.
Working backup/export functionality.
Working Trash and restore functionality.
Windows startup launcher.
Complete documentation.
Verified acceptance tests.

At the end of development, provide a concise completion report containing:

Implemented features.
Actual technology versions.
Final folder structure.
Database location.
Uploaded document location.
How to start the application.
How to stop the application.
How to create a backup.
Tests executed and their results.
Known limitations or unfinished work.

Do not describe unimplemented functionality as finished.

37. FINAL EXECUTION DIRECTIVE

You have the complete approved product specification.

Do not restart the discovery process.

Do not ask the user to repeat decisions already documented here.

Do not stop at architecture diagrams or planning documents.

Proceed with autonomous implementation.

Make routine technical decisions independently while preserving every approved product requirement.

Build a reliable, maintainable, local-first personal Job and Internship Application Manager.

The finished application must be usable for real daily job-search management and must protect the user's application history, resumes, offer letters and other personal files.

Begin by inspecting the project directory, establishing the application/data folder structure, creating the architecture and database foundation, and then implementing the complete application.