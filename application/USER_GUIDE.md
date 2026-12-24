# User Guide

## Navigation & Quick Add

The left sidebar contains:
- **Workspace**: Dashboard, Applications, Opportunity Wishlist, Follow-up Calendar
- **Management**: Resume Library, Offers, Rejections
- **System**: Trash, Settings

Use **Quick Add** (top of sidebar or header) from anywhere to create a **New Application**, **New Job Idea**, **Add Resume**, or **Add Follow-up**.

## Dashboard

Shows 8 clickable cards derived live from SQLite:
- **Total Applications** → opens Applications
- **Active Applications** → opens Applications filtered to active stages
- **Upcoming Follow-ups** → opens Follow-up Calendar (upcoming)
- **Overdue Follow-ups** → opens Follow-up Calendar (overdue)
- **Upcoming Application Deadlines** → opens Applications filtered to upcoming deadlines
- **Offers Received** → opens Offers
- **Saved Job Ideas Count** → opens Opportunity Wishlist
- **Recent Activity** → scrolls to the chronological activity feed

Use the optional date range inputs at top right to filter statistics.

## Applications

- Default view is a paginated table (50 records per page), newest first.
- Use the search bar (company, role, recruiter email, notes, website, source) and **Filters** panel to combine filters.
- Pipeline stages are fixed (`Saved / Interested` → `Preparing to apply` → `Applied` → `Follow-up pending` → `Interview` → `Offer received` → `Rejected`) and can be changed in any order.
- A duplicate warning appears if a similar company and role exist, while still letting you proceed if intended.
- Click a company name or the eye icon to open the centered details modal with tabs for **Overview**, **Follow-ups**, **Offers & Rejections**, **Comms & Files**, and **Activity**.
- Compensation uses **INR** with Indian numbering (`₹1,000`, `₹15,000`, `₹1,00,000`, `₹12,50,000`). Choose **Paid**, **Unpaid (₹0)**, or **Undisclosed**.

## Opportunity Wishlist

- Save companies and potential roles without creating an application yet.
- Choose priority manually (**Important** or **Normal** — no default).
- Default sort puts **Important** first.
- Click **Convert** to open a prefilled Application form. Confirming creates a separate application and **keeps the original wishlist item intact**.

## Follow-up Calendar & Notifications

- Monthly calendar displays **follow-up reminders** and **application deadlines**.
- Click any date to inspect its events and open linked applications.
- Overdue follow-ups remain visible and highlighted until **manually completed** or **rescheduled**.
- Switch to **Follow-ups & History** tab to search and inspect completed follow-ups.
- Scheduling suggests a date automatically based on your **Default follow-up interval** in Settings (you can override it anytime).
- **Notifications** (bell icon top-right) are in-app only and run checks daily while the local app is open (default 10:00 AM daily summary, 2 days before follow-up, 3 days before deadline, daily overdue alerts).

## Resume Library

- Flat list storing **PDF files only** (max 20 MB).
- Upload new versions without ever overwriting older PDFs.
- Associate each resume version with multiple target job roles.
- Select resumes manually in applications; the exact linked version remains identifiable even after newer versions are uploaded.

## Offers & Rejections

- **Offers**: Link to an application, record INR compensation, joining date, internship duration, offer received date, acceptance deadline, notes, and upload an offer letter PDF.
- **Rejections**: Link to an application, record date, optional reason, interview feedback, manually pasted rejection email/communication, and notes. Rejected applications remain preserved.

## Communications & Attachments

- Open an application details modal → **Comms & Files** tab.
- Manually enter HR/recruiter emails, subjects, notes, and attach files (`PDF`, `PNG`, `JPG`, `JPEG`, `TXT`, max 20 MB).
- Files are never previewed inline; click **Open** (external tab) or **Save** (download).

## Trash

- Deleting records moves them to **Trash** (soft delete).
- Open **Trash** to **Restore** records with all relationships intact, or **Delete Permanently** (confirmation required; shared files still referenced elsewhere remain protected).

## Backups & Exports

Go to **Settings → Backup & Export**:
- **Create Complete Backup (ZIP)**: Saves a self-contained archive inside `JobManagerData/backups/` containing a consistent SQLite snapshot, JSON export, manifest, and all uploaded files.
- **Export JSON**: Downloads structured application data and relationships.
- **CSV Exports**: Download CSVs for Applications, Wishlist, Follow-ups, Offers, Rejections, and Resumes.
- **Export Original Files (ZIP)**: Downloads all unmodified uploaded files organized by category.
