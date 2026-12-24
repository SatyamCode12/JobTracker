const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { bootstrapContext } = require('../server/src/index');
const { runIntegrityChecks } = require('../server/src/db/integrity');
const { toLocalDateString, addDaysToLocalDate } = require('../server/src/utils/format');

const CSRF = { 'X-JobManager-Request': '1' };

// Minimal valid file buffers matching real magic bytes
const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'utf8');
const SAMPLE_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
]);
const SAMPLE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
const SAMPLE_TXT = Buffer.from('Interview notes from HR screening call.\n', 'utf8');
const FAKE_PDF = Buffer.from('NOT A REAL PDF FILE', 'utf8');

async function startTempServer(dataDir) {
  const ctx = bootstrapContext({ dataDir, port: 0, host: '127.0.0.1' });
  const server = await new Promise((resolve) => {
    const s = ctx.app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, ctx, baseUrl };
}

async function stopTempServer(server, ctx) {
  await new Promise((resolve) => server.close(resolve));
  ctx.conn.close();
}

async function apiJson(baseUrl, urlPath, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      ...(method !== 'GET' ? CSRF : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, json, text, headers: res.headers };
}

async function uploadForm(baseUrl, urlPath, formData, method = 'POST') {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: { ...CSRF },
    body: formData,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, json };
}

async function runTests() {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobmgr-e2e-'));
  console.log(`Running E2E acceptance tests with isolated dataDir: ${tmpDataDir}`);

  let passed = 0;
  const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  let instance = await startTempServer(tmpDataDir);
  let { baseUrl, ctx } = instance;

  try {
    const today = toLocalDateString();
    const yesterday = addDaysToLocalDate(today, -1);
    const inTwoDays = addDaysToLocalDate(today, 2);
    const inThreeDays = addDaysToLocalDate(today, 3);
    const inFiveDays = addDaysToLocalDate(today, 5);

    // Security check: missing CSRF header must be blocked for state-changing requests
    await check('Security: CSRF header enforced on POST', async () => {
      const res = await fetch(`${baseUrl}/api/applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName: 'Bad', jobRole: 'Role' }),
      });
      assert.equal(res.status, 403);
    });

    // Data separation check: DB exists in temp dataDir, NOT inside application/
    await check('Data separation: SQLite DB created in external dataDir', async () => {
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'database', 'jobs.sqlite')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'uploads', 'resumes')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'uploads', 'offers')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'uploads', 'communications')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'uploads', 'attachments')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'backups')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'exports')));
      assert.ok(fs.existsSync(path.join(tmpDataDir, 'logs')));
    });

    // Job categories CRUD preserving history
    let jobTypes = [];
    await check('Job categories: seeded, add, rename, safe delete', async () => {
      const list = await apiJson(baseUrl, '/api/job-types');
      assert.equal(list.status, 200);
      assert.equal(list.json.length, 7);
      jobTypes = list.json;

      const added = await apiJson(baseUrl, '/api/job-types', {
        method: 'POST',
        body: { name: 'Summer Fellowship' },
      });
      assert.equal(added.status, 201);

      const renamed = await apiJson(baseUrl, `/api/job-types/${added.json.id}`, {
        method: 'PUT',
        body: { name: 'Research Fellowship' },
      });
      assert.equal(renamed.status, 200);
      assert.equal(renamed.json.name, 'Research Fellowship');

      // Attach an application to it, then remove the category and verify historical label preserved
      const appTmp = await apiJson(baseUrl, '/api/applications', {
        method: 'POST',
        body: {
          companyName: 'IISc Lab',
          jobRole: 'Fellow',
          jobTypeId: added.json.id,
          stage: 'Saved / Interested',
        },
      });
      assert.equal(appTmp.status, 201);

      const del = await apiJson(baseUrl, `/api/job-types/${added.json.id}`, { method: 'DELETE' });
      assert.equal(del.status, 200);
      assert.equal(del.json.preservedApplications, 1);

      const fetched = await apiJson(baseUrl, `/api/applications/${appTmp.json.id}`);
      assert.equal(fetched.json.jobTypeName, 'Research Fellowship');
    });

    // Resume workflow: PDF-only, version preservation, multi-role, exact version linking
    let resumeV1, resumeV2;
    await check('Resume workflow: upload v1 & v2, reject fake/non-PDF, multi-role tags', async () => {
      const fd1 = new FormData();
      fd1.append('file', new Blob([SAMPLE_PDF], { type: 'application/pdf' }), 'resume.pdf');
      fd1.append('name', 'Full-Stack Resume');
      fd1.append('versionLabel', 'v1.0');
      fd1.append('roles', JSON.stringify(['Full-Stack Developer', 'Backend Engineer']));
      const r1 = await uploadForm(baseUrl, '/api/resumes', fd1);
      assert.equal(r1.status, 201);
      resumeV1 = r1.json;
      assert.deepEqual(resumeV1.roles.sort(), ['Backend Engineer', 'Full-Stack Developer']);

      const fd2 = new FormData();
      fd2.append('file', new Blob([SAMPLE_PDF], { type: 'application/pdf' }), 'resume.pdf');
      fd2.append('name', 'Full-Stack Resume');
      fd2.append('versionLabel', 'v2.0');
      fd2.append('roles', JSON.stringify(['Full-Stack Developer']));
      const r2 = await uploadForm(baseUrl, '/api/resumes', fd2);
      assert.equal(r2.status, 201);
      resumeV2 = r2.json;
      assert.notEqual(resumeV1.file.id, resumeV2.file.id);

      // Verify both versions exist simultaneously
      const listRes = await apiJson(baseUrl, '/api/resumes');
      assert.ok(listRes.json.some((r) => r.id === resumeV1.id));
      assert.ok(listRes.json.some((r) => r.id === resumeV2.id));

      // Reject non-PDF extension
      const badExt = new FormData();
      badExt.append('file', new Blob([SAMPLE_TXT], { type: 'text/plain' }), 'resume.txt');
      badExt.append('name', 'Bad');
      const rBadExt = await uploadForm(baseUrl, '/api/resumes', badExt);
      assert.equal(rBadExt.status, 400);

      // Reject spoofed PDF (wrong magic bytes)
      const badMagic = new FormData();
      badMagic.append('file', new Blob([FAKE_PDF], { type: 'application/pdf' }), 'spoof.pdf');
      badMagic.append('name', 'Spoof');
      const rBadMagic = await uploadForm(baseUrl, '/api/resumes', badMagic);
      assert.equal(rBadMagic.status, 400);
    });

    // Application workflow: create, duplicate check, edit, stage change, activity history, restart persistence
    let app1;
    await check('Application workflow: create, duplicate warn, edit, stage change, resume link', async () => {
      const created = await apiJson(baseUrl, '/api/applications', {
        method: 'POST',
        body: {
          companyName: 'Razorpay',
          jobRole: 'Software Engineering Intern',
          jobTypeId: jobTypes[0].id,
          location: 'Bengaluru',
          recruiterEmail: 'hr@razorpay.example',
          companyWebsite: 'https://razorpay.com',
          applicationUrl: 'https://careers.razorpay.com/intern',
          dateApplied: today,
          deadline: inThreeDays,
          compensationMin: 40000,
          compensationMax: 50000,
          compensationPeriod: 'monthly',
          compensationIsUnpaid: false,
          compensationUndisclosed: false,
          stage: 'Applied',
          priority: 'Important',
          source: 'Careers Page',
          resumeId: resumeV1.id,
          notes: 'Strong backend fit',
        },
      });
      assert.equal(created.status, 201);
      app1 = created.json;
      assert.equal(app1.resumeUsed.id, resumeV1.id);
      assert.equal(app1.resumeUsed.versionLabel, 'v1.0');

      // Duplicate warning check
      const dup = await apiJson(baseUrl, '/api/applications/duplicates?companyName=Razorpay&jobRole=Software');
      assert.equal(dup.status, 200);
      assert.ok(dup.json.length >= 1);

      // Edit application
      const edited = await apiJson(baseUrl, `/api/applications/${app1.id}`, {
        method: 'PUT',
        body: { notes: 'Updated prep notes', location: 'Bengaluru / Hybrid' },
      });
      assert.equal(edited.status, 200);
      assert.equal(edited.json.location, 'Bengaluru / Hybrid');

      // Change stage freely
      const staged = await apiJson(baseUrl, `/api/applications/${app1.id}/stage`, {
        method: 'PATCH',
        body: { stage: 'Interview' },
      });
      assert.equal(staged.status, 200);
      assert.equal(staged.json.stage, 'Interview');
      assert.ok(staged.json.activity.some((a) => a.action === 'stage_changed'));

      // Verify exact resume version still linked even after v2 exists
      assert.equal(staged.json.resumes[0].id, resumeV1.id);
      assert.equal(staged.json.resumes[0].versionLabel, 'v1.0');
    });

    // Wishlist workflow: require priority (no default), Important-first sorting, convert preserving original
    let wish1;
    await check('Wishlist workflow: manual priority, Important-first, non-destructive convert', async () => {
      const noPriority = await apiJson(baseUrl, '/api/wishlist', {
        method: 'POST',
        body: { companyName: 'Stripe', jobRole: 'Intern' },
      });
      assert.equal(noPriority.status, 400);

      await apiJson(baseUrl, '/api/wishlist', {
        method: 'POST',
        body: { companyName: 'Alpha Corp', jobRole: 'QA Intern', priority: 'Normal' },
      });

      const important = await apiJson(baseUrl, '/api/wishlist', {
        method: 'POST',
        body: {
          companyName: 'Zeta Labs',
          jobRole: 'Platform Intern',
          priority: 'Important',
          websiteUrl: 'https://zeta.example',
          location: 'Remote',
          deadline: inFiveDays,
          notes: 'Great engineering blog',
        },
      });
      assert.equal(important.status, 201);
      wish1 = important.json;

      const list = await apiJson(baseUrl, '/api/wishlist');
      assert.equal(list.json[0].priority, 'Important');

      // Convert manually via application creation with wishlistItemId
      const converted = await apiJson(baseUrl, '/api/applications', {
        method: 'POST',
        body: {
          companyName: wish1.companyName,
          jobRole: wish1.jobRole,
          companyWebsite: wish1.websiteUrl,
          location: wish1.location,
          deadline: wish1.deadline,
          notes: wish1.notes,
          stage: 'Preparing to apply',
          wishlistItemId: wish1.id,
        },
      });
      assert.equal(converted.status, 201);
      assert.equal(converted.json.linkedWishlistItems[0].id, wish1.id);

      // Verify original wishlist record still exists
      const stillThere = await apiJson(baseUrl, `/api/wishlist/${wish1.id}`);
      assert.equal(stillThere.status, 200);
      assert.equal(stillThere.json.linkedApplications[0].id, converted.json.id);
    });

    // Follow-up workflow: multiple follow-ups, complete one, reschedule another, overdue + calendar
    await check('Follow-up workflow: multiple records, complete, reschedule, overdue, calendar', async () => {
      const fu1 = await apiJson(baseUrl, '/api/follow-ups', {
        method: 'POST',
        body: { applicationId: app1.id, scheduledDate: yesterday, notes: 'First ping' },
      });
      assert.equal(fu1.status, 201);
      assert.equal(fu1.json.isOverdue, true);

      const fu2 = await apiJson(baseUrl, '/api/follow-ups', {
        method: 'POST',
        body: { applicationId: app1.id, scheduledDate: inTwoDays, notes: 'Second check-in' },
      });
      assert.equal(fu2.status, 201);

      const fu3 = await apiJson(baseUrl, '/api/follow-ups', {
        method: 'POST',
        body: { applicationId: app1.id, scheduledDate: yesterday, notes: 'Overdue stays visible' },
      });
      assert.equal(fu3.status, 201);

      const completed = await apiJson(baseUrl, `/api/follow-ups/${fu1.json.id}/complete`, {
        method: 'POST',
        body: { notes: 'Sent follow-up email' },
      });
      assert.equal(completed.json.status, 'completed');
      assert.ok(completed.json.completedAt);

      const rescheduled = await apiJson(baseUrl, `/api/follow-ups/${fu2.json.id}/reschedule`, {
        method: 'POST',
        body: { scheduledDate: inFiveDays },
      });
      assert.equal(rescheduled.json.scheduledDate, inFiveDays);
      assert.equal(rescheduled.json.rescheduleCount, 1);

      const overdue = await apiJson(baseUrl, '/api/follow-ups?status=overdue');
      assert.ok(overdue.json.some((f) => f.id === fu3.json.id));

      const dt = new Date();
      const cal = await apiJson(baseUrl, `/api/follow-ups/calendar?year=${dt.getFullYear()}&month=${dt.getMonth() + 1}`);
      assert.equal(cal.status, 200);
      assert.ok(cal.json.events.some((e) => e.type === 'follow_up'));
      assert.ok(cal.json.overdueFollowUps.length >= 1);
    });

    // Offer workflow + notification
    await check('Offer workflow: PDF offer letter upload and acceptance deadline notification', async () => {
      const fd = new FormData();
      fd.append('applicationId', app1.id);
      fd.append('compensationMin', '1250000');
      fd.append('compensationPeriod', 'annual');
      fd.append('offerReceivedDate', today);
      fd.append('acceptanceDeadline', inTwoDays);
      fd.append('file', new Blob([SAMPLE_PDF], { type: 'application/pdf' }), 'offer-letter.pdf');
      const created = await uploadForm(baseUrl, '/api/offers', fd);
      assert.equal(created.status, 201);
      assert.ok(created.json.offerLetterFile?.id);

      const notifs = await apiJson(baseUrl, '/api/notifications');
      assert.ok(notifs.json.items.some((n) => n.eventType === 'offer_deadline'));
      assert.ok(notifs.json.items.some((n) => n.eventType === 'overdue_follow_up'));
      assert.ok(notifs.json.items.some((n) => n.eventType === 'upcoming_deadline'));
    });

    // Rejection workflow
    await check('Rejection workflow: optional reason & feedback, application remains accessible', async () => {
      const rj = await apiJson(baseUrl, '/api/rejections', {
        method: 'POST',
        body: {
          applicationId: app1.id,
          rejectionDate: today,
          reason: 'Position filled',
          interviewFeedback: 'Strong systems fundamentals',
          communicationText: 'Thank you for interviewing...',
        },
      });
      assert.equal(rj.status, 201);
      const stillApp = await apiJson(baseUrl, `/api/applications/${app1.id}`);
      assert.equal(stillApp.status, 200);
      assert.equal(stillApp.json.rejections.length, 1);
    });

    // File workflow: valid PDF, PNG, JPEG, TXT; reject unsupported; reject >20 MB; download works
    let uploadedTxtFileId;
    await check('File workflow: PDF/PNG/JPEG/TXT accepted, unsupported & >20MB rejected', async () => {
      const samples = [
        { name: 'doc.pdf', data: SAMPLE_PDF, type: 'application/pdf' },
        { name: 'shot.png', data: SAMPLE_PNG, type: 'image/png' },
        { name: 'photo.jpg', data: SAMPLE_JPEG, type: 'image/jpeg' },
        { name: 'notes.txt', data: SAMPLE_TXT, type: 'text/plain' },
      ];
      for (const s of samples) {
        const fd = new FormData();
        fd.append('file', new Blob([s.data], { type: s.type }), s.name);
        const r = await uploadForm(baseUrl, `/api/applications/${app1.id}/attachments`, fd);
        assert.equal(r.status, 201, `Expected ${s.name} to upload`);
        if (s.name === 'notes.txt') {
          uploadedTxtFileId = r.json.attachments.find((a) => a.originalName === 'notes.txt').fileId;
        }
      }

      // Reject .exe
      const bad = new FormData();
      bad.append('file', new Blob([Buffer.from('MZtest')], { type: 'application/octet-stream' }), 'evil.exe');
      const rBad = await uploadForm(baseUrl, `/api/applications/${app1.id}/attachments`, bad);
      assert.equal(rBad.status, 400);

      // Reject > 20 MB
      const bigBuf = Buffer.alloc(20 * 1024 * 1024 + 1024, 0x41);
      const tooBig = new FormData();
      tooBig.append('file', new Blob([bigBuf], { type: 'text/plain' }), 'huge.txt');
      const rBig = await uploadForm(baseUrl, `/api/applications/${app1.id}/attachments`, tooBig);
      assert.equal(rBig.status, 413);

      // Verify controlled download returns original content
      const dl = await fetch(`${baseUrl}/api/files/${uploadedTxtFileId}/download`);
      assert.equal(dl.status, 200);
      assert.equal(await dl.text(), SAMPLE_TXT.toString('utf8'));
    });

    // Dashboard workflow: all 8 widgets present and accurate
    await check('Dashboard workflow: all 8 widgets derived from DB', async () => {
      const dash = await apiJson(baseUrl, '/api/dashboard');
      assert.equal(dash.status, 200);
      const w = dash.json.widgets;
      assert.ok(w.totalApplications >= 3);
      assert.ok(w.activeApplications >= 3);
      assert.ok(w.upcomingFollowUps >= 1);
      assert.ok(w.overdueFollowUps >= 1);
      assert.ok(w.upcomingDeadlines >= 1);
      assert.ok(w.offersReceived >= 1);
      assert.ok(w.savedJobIdeas >= 2);
      assert.ok(w.recentActivity.length >= 5);
    });

    // Restart persistence test
    await check('Persistence: close and reopen server preserves DB & uploaded files', async () => {
      await stopTempServer(instance.server, instance.ctx);
      instance = await startTempServer(tmpDataDir);
      baseUrl = instance.baseUrl;
      ctx = instance.ctx;

      const fetched = await apiJson(baseUrl, `/api/applications/${app1.id}`);
      assert.equal(fetched.status, 200);
      assert.equal(fetched.json.companyName, 'Razorpay');

      const dl = await fetch(`${baseUrl}/api/files/${uploadedTxtFileId}/download`);
      assert.equal(dl.status, 200);
    });

    // Backup & Export workflow
    await check('Backup & export workflow: complete ZIP, JSON, 6 CSVs, original files ZIP', async () => {
      const bkp = await apiJson(baseUrl, '/api/backups', { method: 'POST', body: {} });
      assert.equal(bkp.status, 201);
      assert.ok(bkp.json.filename.endsWith('.zip'));
      assert.ok(bkp.json.fileCount >= 7);

      const jsonRes = await apiJson(baseUrl, '/api/exports/json');
      assert.equal(jsonRes.status, 200);
      assert.equal(jsonRes.json.currency, 'INR');
      assert.ok(jsonRes.json.data.applications.length >= 3);

      for (const col of ['applications', 'wishlist', 'follow_ups', 'offers', 'rejections', 'resumes']) {
        const csvRes = await fetch(`${baseUrl}/api/exports/csv/${col}`);
        assert.equal(csvRes.status, 200, `CSV ${col} should succeed`);
        const txt = await csvRes.text();
        assert.ok(txt.includes(','), `CSV ${col} should contain header commas`);
      }

      const filesZip = await fetch(`${baseUrl}/api/exports/files`);
      assert.equal(filesZip.status, 200);
      const buf = Buffer.from(await filesZip.arrayBuffer());
      assert.ok(buf.length > 100);
    });

    // Trash workflow: soft delete, view in Trash, restore with relationships intact
    await check('Trash workflow: soft delete and restore application preserving docs', async () => {
      const del = await apiJson(baseUrl, `/api/applications/${app1.id}`, { method: 'DELETE' });
      assert.equal(del.status, 200);

      const trashList = await apiJson(baseUrl, '/api/trash');
      const trashItem = trashList.json.find((t) => t.entityId === app1.id);
      assert.ok(trashItem, 'Deleted app should appear in Trash');

      const restored = await apiJson(baseUrl, `/api/trash/${trashItem.id}/restore`, { method: 'POST' });
      assert.equal(restored.status, 200);

      const fetched = await apiJson(baseUrl, `/api/applications/${app1.id}`);
      assert.equal(fetched.status, 200);
      assert.equal(fetched.json.attachments.length, 4);
      assert.equal(fetched.json.resumes.length, 1);
    });

    // Integrity check
    await check('SQLite integrity: zero corruption and zero FK violations', async () => {
      const integrity = runIntegrityChecks(ctx.conn);
      assert.equal(integrity.ok, true, JSON.stringify(integrity));
    });

    console.log(`\nALL ${passed} E2E ACCEPTANCE TEST GROUPS PASSED!`);
  } finally {
    await stopTempServer(instance.server, instance.ctx);
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n[FAIL] Acceptance test failed:', err);
  process.exit(1);
});
