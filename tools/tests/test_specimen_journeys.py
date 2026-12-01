"""Run the shipped specimens in Chromium; set CHROME_BIN on nonstandard installs."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
CHROME = os.getenv('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium') or str(Path(os.getenv('PROGRAMFILES', '')) / 'Google/Chrome/Application/chrome.exe')


@unittest.skipIf(
    os.getenv('CI') and sys.platform.startswith('win'),
    'Chromium journeys are unstable on Windows CI; run with CHROME_BIN locally',
)
@unittest.skipUnless(Path(CHROME).is_file(), 'Chromium unavailable')
class SpecimenJourneys(unittest.TestCase):
    def journey(self, path, script, *flags):
        source = ROOT / path
        harness = '''<script>addEventListener('load', async () => {
          const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)],
            check=(v,msg)=>{if(!v)throw Error(msg)}, click=s=>q(s).click(),
            enter=(s,v,e='input')=>{q(s).value=v;q(s).dispatchEvent(new Event(e,{bubbles:true}))},
            wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
          try { SCRIPT; document.body.textContent='JOURNEY PASSED' }
          catch(e){document.body.textContent='FAILED: '+e.message}
        })</script>'''.replace('SCRIPT', script)
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / 'journey.html'
            page.write_text(source.read_text('utf8').replace('<head>', f'<head><base href="{source.as_uri()}">').replace('</body>', harness+'</body>'), 'utf8')
            result = subprocess.run([CHROME, '--headless', '--disable-gpu', '--allow-file-access-from-files', '--no-first-run',
                                     '--disable-background-networking', '--disable-component-update', '--disable-sync',
                                     '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND', f'--user-data-dir={tmp}/profile',
                                     '--virtual-time-budget=15000', *flags, '--dump-dom', page.as_uri()], capture_output=True, timeout=75)
            self.assertRegex(result.stdout, rb'<body(?: [^>]*)?>JOURNEY PASSED</body>', result.stdout[-500:])

    def test_approval_is_not_execution_and_decline_is_not_restore(self):
        self.journey('extensions/intelligence/examples/approval.html', '''
          const step=k=>click(`[data-step=${k}]`), archived=()=>all('[data-project]').filter(r=>r.textContent.endsWith('Archived')),
            phase=()=>q('#approval-status').textContent;
          step('execute');check(!archived().length,'executed without approval');
          step('approve');check(!archived().length && phase().startsWith('Approved.'),'approval changed records');
          step('decline');check(!archived().length && phase().startsWith('Declined.'),'decline changed records');
          step('restart');step('approve');enter('#archive-scope','pier','change');step('execute');
          check(!archived().length && phase().includes('does not apply'),'old approval acted on new scope');
          step('restart');step('approve');step('execute');step('execute');step('decline');
          check(archived().map(r=>r.dataset.project).join()==='north-pier' && phase().startsWith('Executed.'),'wrong scope or repeated execution');
          step('verify');check(phase().startsWith('Verified.') && archived().length===1,'readback changed records');
          step('restore');check(!archived().length && phase().startsWith('Restored.'),'restore failed');
          step('restart');enter('#archive-scope','all','change');step('restart');step('approve');step('execute');step('verify');
          check(archived().length===3 && phase().startsWith('Verified.'),'all-project readback failed');''')

    def test_station_filter_hides_detail_and_returns_focus(self):
        self.journey('patterns/examples/search-discovery.html', '''
          const brief=q('#NP-04'), trigger=q('#NP-04 summary'), back=q('#NP-04 button');
          check(q('#route-count').textContent.startsWith('2 station'),'initial count missing');
          enter('#station-query','NP-04');click('#NP-04 summary');
          check(brief.open && new URL(location.href).searchParams.get('station')==='NP-04','selection not immediate');
          back.focus();back.click();check(!brief.open && document.activeElement===trigger && q('#station-query').value==='NP-04','return lost context');
          trigger.click();back.focus();enter('#route','Inland','change');
          check(!brief.open && brief.hidden && document.activeElement===q('#station-query'),'hidden detail retained focus');
          check(q('#route-count').textContent.startsWith('No matching'),'missing empty state');
          click('#reset-stations');check(q('#route-count').textContent.startsWith('2 station'),'reset failed');''')

    def test_station_index_failure_and_retry_preserve_filters(self):
        self.journey('patterns/examples/search-discovery.html', '''
          enter('#station-query','NP-04');enter('#route','Inland','change');
          check(q('#route-count').textContent.startsWith('No matching'),'empty path missing');
          click('#fail-station-index');
          check(!q('#station-retry').hidden && q('#route-count').textContent.includes('unavailable') && !q('#route-count').textContent.includes('No matching'),'failure presented as empty');
          check(q('#route').value==='Inland' && q('#station-query').value==='NP-04','failure discarded filters');
          click('#station-retry');
          check(q('#station-retry').hidden && q('#route-count').textContent.startsWith('No matching') && document.activeElement.id==='station-query','retry did not use retained filters');
          enter('#route','Harbor','change');click('#fail-station-index');
          check(q('#NP-04').hidden,'failure left an unverified result selectable');
          click('#station-retry');
          check(!q('#NP-04').hidden && q('#route').value==='Harbor' && q('#station-query').value==='NP-04','local index did not recover');''')

    def test_collection_selection_shortlist_and_return_are_bound_to_one_record(self):
        self.journey('patterns/examples/resource-management.html', '''
          const origin=q('#origin-record'), atlas=q('#atlas-record'), link=q('#origin-collection');
          click('#kp-007 a[href="#origin-record"]');
          check(location.hash==='#origin-record' && !origin.hidden && atlas.hidden &&
                getComputedStyle(origin).display!=='none' && !origin.matches('details:not([open])'), 'Origin did not become the only selected detail');
          click('#origin-record [data-return]');
          enter('#brief-filter','archive','change');click('#origin-collection');
          check(document.activeElement===origin.querySelector('h3') && link.getAttribute('aria-current')==='location','detail focus or current marker missing');
          click('#origin-record [data-shortlist]');
          check(q('#brief-shortlist li').textContent.includes('Origin') && all('#brief-shortlist li').length===1,'action did not add only Origin');
          click('#origin-record [data-return]');
          check(location.hash==='#kp-007' && q('#brief-filter').value==='archive' && document.activeElement===link && origin.hidden,'return lost filter, focus, or list state');
          click('#origin-collection');
          check(q('#origin-record [data-shortlist]').getAttribute('aria-pressed')==='true','selection lost the shortlist update');
          click('#origin-record [data-shortlist]');
          check(q('#brief-shortlist').children.length===0 && !q('#brief-shortlist-empty').hidden,'could not undo the shortlist update');''')

    def test_handoff_requires_current_review_and_keeps_receipt_on_its_record(self):
        self.journey('blueprints/examples/enterprise-operations.html', '''
          const enterOwner=v=>enter('#incoming',v), submit=()=>q('#handoff').requestSubmit(), status=()=>q('#handoff-status').textContent;
          const row=id=>q(`[data-work="${id}"]`), owner=id=>row(id).cells[1].textContent;
          enter('#work','EI-12','change');enterOwner('Evening desk');submit();
          check(q('#transfer-diff').textContent.includes('EI-12 · revision 1 · Intake desk → Evening desk'),'review did not snapshot before and after');
          const before=sessionStorage.length;click('#deny');
          check(sessionStorage.length===before && owner('EI-12')==='Intake desk' && q('#incoming').value==='Evening desk','deny wrote or lost input');
          submit();enterOwner('Night desk');click('#permit');
          check(owner('EI-12')==='Intake desk' && q('#transfer-review').hidden && status().includes('Review again'),'edited transfer proceeded');
          submit();click('#desk-edit');click('#permit');
          check(owner('EI-12')==='Intake desk' && status().includes('out of date') && q('#incoming').value==='Night desk','stale commit or lost draft');
          submit();click('#permit');click('#permit');submit();
          check(owner('EI-12')==='Night desk' && row('EI-12').cells[2].textContent==='3' && owner('NP-04')==='Day desk','wrong owner, record or revision');
          check(!q('#receipt').hidden && q('#receipt-body').textContent.includes('EI-12'),'no readback receipt');
          enter('#work','NP-04','change');check(q('#receipt').hidden,'receipt leaked into another record');
          enter('#work','EI-12','change');check(!q('#receipt').hidden && q('#handoff').hidden,'reopened work can be transferred twice');''')

    def test_trust_recovery_checks_draft_and_cancel_is_not_restore(self):
        self.journey('patterns/examples/trust-recovery.html', '''
          const location=()=>q('#draft-location').textContent, title=v=>enter('#draft-title',v), save=()=>q('#draft-edit').requestSubmit();
          click('#prepare-archive');click('#cancel-archive');check(location()==='Working collection','canceled review wrote');
          click('#prepare-archive');title('X');save();
          check(q('#archive-review').hidden && q('#draft-title').value==='X' && q('#saved-draft').textContent==='Shoreline survey','invalid edit lost draft or review');
          title('Tide logs');save();click('#allow-title');check(q('#reviewer-preview').textContent.includes('Tide logs'),'consent preview wrong');
          title('Unpublished title');check(!q('#reviewer-preview').textContent.includes('Unpublished'),'preview leaked unsaved title');
          click('#restore-title');click('#prepare-archive');check(q('#archive-diff').textContent.includes('Tide logs'),'review stale');
          click('#confirm-archive');check(location()==='Archive' && q('#reviewer-preview').textContent.includes('No working draft'),'archive did not change model');
          click('#restore-draft');click('#allow-title');check(location()==='Working collection' && q('#reviewer-preview').textContent.includes('Private'),'restore or revoke failed');''')

    def test_backlog_windows_keep_zero_and_gaps_distinct(self):
        self.journey('extensions/data-visualization/examples/charts.html', '''
          const window=v=>enter('#window-size',v,'change'), count=()=>all('#observations circle').length,
            summary=()=>q('#backlog-summary').textContent, rows=()=>all('#backlog tbody tr:not([hidden])');
          check(q('#backlog-plot').getBoundingClientRect().height>0 && count()===4 && rows().length===6 && summary().includes('1 blank · 1 missing') && !q('#observations polyline'),'full window hidden or invented data');
          window('3:6');check(count()===3 && rows().length===3 && summary().includes('Zero pending at 16:00'),'closing window mismatch');
          window('4:5');check(count()===1 && rows().length===1 && q('#observations circle').getAttribute('cy')==='115','single zero not on baseline');
          window('2:3');check(!count() && rows().length===1 && summary().includes('No numeric observations'),'missing observation became zero');''')

    def test_revision_guard_clears_on_restore_and_save(self):
        self.journey('patterns/examples/creation-editing.html', '''
          const guarded=()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}));
          enter('#title-input','Atlas');q('#create').requestSubmit();click('#check');
          enter('#revision','X');q('#edit').requestSubmit();
          check(guarded() && q('#revision').value==='X' && q('#saved').textContent==='Atlas' && !q('#check-result').textContent.includes('passed'),'invalid edit dropped draft or left check current');
          click('#restore');check(!guarded() && q('#revision').value==='Atlas','restore');enter('#revision','New title');q('#edit').requestSubmit();click('#check');
          check(!guarded() && q('#saved').textContent==='New title' && q('#previous-title').textContent==='Atlas' && q('#check-result').textContent.includes('passed for “New title”'),'saved revision and check disagree');''')

    def test_cancel_creation_discards_only_unsubmitted_input(self):
        self.journey('patterns/examples/creation-editing.html', '''
          enter('#title-input','X');q('#create').requestSubmit();click('#cancel-create');
          check(q('#title-input').value==='' && !q('#title-input').hasAttribute('aria-invalid') && document.activeElement.id==='title-input','cancel did not restore the blank baseline');
          check(q('#saved').textContent==='No draft yet' && q('#revision').disabled && q('#check').disabled && !q('#proposal-queue').children.length,'cancel created or queued a draft');
          enter('#title-input','Shore workshop');q('#create').requestSubmit();
          check(q('#saved').textContent==='Shore workshop' && q('#cancel-create').disabled,'retry failed or created draft can be canceled by the old action');''')

    def test_stale_edit_requires_review_before_saving(self):
        self.journey('patterns/examples/creation-editing.html', '''
          enter('#title-input','Atlas workshop');q('#create').requestSubmit();click('#check');
          enter('#revision','My retained title');click('#desk-revise');
          const outside=q('#saved').textContent;q('#edit').requestSubmit();
          check(outside!=='Atlas workshop' && q('#saved').textContent===outside && q('#revision').value==='My retained title','stale save overwrote desk revision or lost input');
          check(!q('#edit-conflict').hidden && q('#submit-proposal').disabled && q('#conflict-saved').textContent.includes(outside),'conflict did not disclose authoritative revision or invalidate submit');
          click('#review-latest');
          check(q('#saved').textContent===outside && q('#revision').value==='My retained title' && !q('#edit-conflict').hidden,'review wrote or dropped the edit');
          q('#edit').requestSubmit();
          check(q('#saved').textContent==='My retained title' && q('#previous-title').textContent===outside && q('#edit-conflict').hidden,'reviewed retry did not persist/read back');''')

    def test_consent_gates_local_reviewer_action_and_fails_closed(self):
        self.journey('patterns/examples/trust-recovery.html', '''
          const result=()=>q('#reviewer-access-result').textContent;
          click('#read-reviewer-title');check(!result().includes('Shoreline survey'),'private draft disclosed');
          click('#allow-title');enter('#draft-title','Unpublished edit');click('#read-reviewer-title');
          check(result().includes('Shoreline survey') && !result().includes('Unpublished edit'),'granted action did not restrict disclosure to saved data');
          click('#allow-title');click('#read-reviewer-title');check(!result().includes('Shoreline survey'),'revocation did not block read');
          Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Unavailable','SecurityError')}});
          click('#allow-title');click('#read-reviewer-title');
          check(!q('#allow-title').checked && !result().includes('Shoreline survey') && q('#consent-status').textContent.includes('could not be recorded'),'storage failure allowed disclosure');''')

    def test_onboarding_pauses_and_resumes_without_storage(self):
        self.journey('patterns/examples/identity-onboarding.html', '''
          check(q('#setup-pause') && q('#setup-pause').disabled,'cannot pause before choosing a station');
          Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Unavailable','SecurityError')}});
          enter('#first-station','intake','change');
          check(q('#setup-progress').value===0 && q('#first-reading').textContent.includes('23 samples'),'station preview did not configure setup');
          check(q('#setup-verify').disabled && !q('#setup-reviewed').disabled,'observation review gate missing');
          q('#setup-reviewed').click();
          check(q('#setup-progress').value===1 && !q('#setup-verify').disabled,'review did not unlock verification');
          click('#setup-pause');
          check(q('#setup-work').hidden && q('#setup-status').textContent.includes('only on this page'),'paused setup assumed reload persistence');
          click('#setup-resume');
          check(q('#first-station').value==='intake' && q('#setup-reviewed').checked && document.activeElement.id==='setup-verify' && q('#setup-progress').value===1,'resume lost the reviewed station or next action');
          click('#setup-verify');
          check(q('#setup-progress').value===2 && q('#first-reading').textContent.includes('East Intake'),'no verified first reading');
          click('#setup-pause');click('#setup-resume');
          check(q('#setup-progress').value===2 && document.activeElement.id==='setup-complete','resume lost completed reading');
          enter('#first-station','pier','change');
          check(q('#setup-progress').value===0 && !q('#setup-reviewed').checked && q('#setup-complete').hidden,'previous completion leaked into another station');''')

    def test_proposal_submission_reads_queue_and_invalidates_stale_review(self):
        self.journey('patterns/examples/creation-editing.html', '''
          check(q('#submit-proposal') && q('#submit-proposal').disabled && !q('#proposal-queue').children.length,'submission falsely available before draft');
          enter('#title-input','Atlas workshop');q('#create').requestSubmit();click('#check');
          enter('#revision','X');q('#edit').requestSubmit();click('#submit-proposal');
          check(q('#submit-proposal').disabled && !q('#proposal-queue').children.length && q('#saved').textContent==='Atlas workshop','invalid edit wrote or discarded saved draft');
          click('#restore');click('#check');click('#submit-proposal');
          const first=q('#proposal-receipt').textContent;
          click('#submit-proposal');
          check(first.includes('WP-01') && first.includes('Atlas workshop') && q('#proposal-receipt').textContent===first && q('#proposal-queue').children.length===1,'receipt missing or repeat duplicated the first submission');
          enter('#revision','Evening workshop');q('#edit').requestSubmit();
          check(q('#submit-proposal').disabled && q('#proposal-queue').children.length===1,'old review stayed actionable or prior receipt was discarded');
          click('#check');click('#submit-proposal');
          check(q('#saved').textContent==='Evening workshop' && q('#proposal-queue').children.length===2 && q('#proposal-receipt').textContent.includes('WP-02'),'newly verified revision was not submitted');''')

    def test_dashboard_follows_up_only_on_missing_reading(self):
        self.journey('patterns/examples/dashboard-overview.html', '''
          enter('#desk-period','pm','change');
          check(q('#desk-readings').textContent==='1 of 3' && q('#desk-evidence [data-reading="0"]').textContent.includes('Rock Shelf'),'zero lost as evidence');
          check(all('#desk-exceptions button').length===2 && !q('#desk-exceptions').textContent.includes('Rock Shelf'),'zero incorrectly eligible for follow-up');
          const first=q('#desk-exceptions button');first.focus();first.click();
          check(q('#desk-followup').open && q('#desk-task-title').textContent.includes('Birch Cove'),'wrong detail opened');
          click('#desk-task-cancel');await wait(180);
          check(!q('#desk-task-log').children.length && document.activeElement===first,'cancel wrote a task or lost focus');
          first.click();click('#desk-task-record');await wait(180);
          check(q('#desk-task-log').children.length===1 && q('#desk-task-log').textContent.includes('Birch Cove'),'task did not appear in queue');
          first.click();click('#desk-task-record');await wait(180);
          check(q('#desk-task-log').children.length===1 && q('#desk-readings').textContent==='1 of 3' && q('#desk-exceptions li').textContent.includes('Reading still missing'),'repeat duplicated request or invented a reading');
          enter('#desk-period','am','change');enter('#desk-period','pm','change');
          check(q('#desk-exceptions li').textContent.includes('Request queued') && q('#desk-task-log').children.length===1,'period switch lost recorded follow-up');''')

    def test_static_alert_offers_no_phantom_retry(self):
        self.journey('components/feedback.html', "check(!/retry|review the example field/i.test(q('.alert.danger').textContent),'missing recovery control')")

    def test_shell_link_names_its_destination(self):
        self.journey('components/application-shell.html', "const link=q('[href=\"#shell-main\"]');check(link.textContent===q('#shell-main h3').textContent,'wrong destination')")

    def test_project_filter_and_clear(self):
        self.journey('components/input-field.html', "enter('#search-project','ORig');check(all('[data-results] li:not([hidden])').map(x=>x.textContent).join()==='Origin','filter');enter('#search-project','absent');check(!q('[data-results] li:not([hidden])'),'empty');click('[data-clear]');check(all('[data-results] li:not([hidden])').length===3,'clear')")

    def test_multiline_preview_preserves_whitespace(self):
        self.journey('components/text-area.html', r"for(const v of ['  first\nsecond  ',' \n ','']){enter('textarea',v,'change');check(q('[data-preview]').textContent===`Description: ${v||'empty'}.`,'lost whitespace')}check(getComputedStyle(q('[data-preview]')).whiteSpace==='pre-wrap','collapsed visually')")

    def test_toast_replaces_deadline_and_dismisses(self):
        self.journey('components/feedback.html', "const show=()=>click('[data-toast]'), text=()=>q('[data-toast-output]').textContent;show();const first=text();await wait(4000);show();await wait(2500);check(text() && text()!==first,'stale timer or repeated message');await wait(4000);check(!text(),'never expired');show();click('[data-dismiss-toast]');await wait(200);check(!text() && q('[data-dismiss-toast]').hidden,'dismiss')")

    def test_period_and_digest_initial_and_changed_selection(self):
        for page in ['dashboard-overview','settings-preferences']:
            with self.subTest(page=page):
                self.journey(f'patterns/examples/{page}.html', "const verify=()=>{const selected=all('[aria-pressed=true][data-result]');check(selected.length===1 && selected[0].dataset.result===q('[data-choice] [role=status]').textContent,'selection mismatch');check(q('[data-result][aria-pressed=false]'),'missing inactive state')};verify();click('[data-result][aria-pressed=false]');verify()")

    def test_beacon_counts_independent_blockers_and_verifies_recovery(self):
        self.journey('examples/beacon-check.html', '''
          const run=()=>click('button[type=submit]'), status=()=>q('[role=status]').textContent;
          const expect=(count, ...fixes)=>{
            check(status().includes(`${count} of 2 checks passed.`),'wrong pass count');
            for(const fix of ['Power pack to Charged','Antenna feed to Seated'])
              check(status().includes(fix)===fixes.includes(fix),'wrong recovery guidance');
          };
          check(status().includes('Not checked'),'verified before activation');
          run();expect(1,'Antenna feed to Seated');
          enter('#power','depleted');run();expect(0,'Power pack to Charged','Antenna feed to Seated');
          enter('#antenna','seated');run();expect(1,'Power pack to Charged');
          enter('#power','charged');run();expect(2);
          check(status().includes('Ready:') && q('.beacon-panel').dataset.state==='ready','not ready after both fixes');
        ''')

    def test_beacon_discards_stale_result_and_ignores_duplicate_submit(self):
        self.journey('examples/beacon-check.html', '''
          const button=q('button[type=submit]'), status=q('[role=status]'), scene=q('.beacon-panel');
          const watcher=new MutationObserver(()=>{});
          watcher.observe(status,{childList:true,subtree:true,characterData:true});
          button.focus();button.click();
          check(document.activeElement===button && scene.dataset.state==='blocked','check moved focus or did not block');
          check(watcher.takeRecords().length>0,'result never updated');
          button.click();check(!watcher.takeRecords().length,'duplicate live update');
          q('#antenna').focus();enter('#antenna','seated');
          check(document.activeElement===q('#antenna') && scene.dataset.state==='stale','edit moved focus or kept old scene');
          check(/run the check again/i.test(status.textContent) && !/checks passed|disconnected/i.test(status.textContent),'old result persisted');
          watcher.takeRecords();enter('#power','depleted','change');
          check(!watcher.takeRecords().length,'repeated stale announcement');
          q('svg').remove();button.click();
          check(status.textContent.includes('Power pack to Charged'),'check depends on SVG');
        ''')

    def test_beacon_routes_each_failure_locally_and_cancels_ready_sequence(self):
        self.journey('examples/beacon-check.html', '''
          const figure=q('.beacon-plate'), run=()=>click('button[type=submit]');
          const animations=()=>figure.getAnimations({subtree:true});
          const route=()=>animations().filter(a=>a.effect.target.matches('[data-trace], .beacon-pulse'));
          const expect=(...names)=>check(route().map(a=>a.effect.target.dataset.trace || 'pulse').sort().join()===names.sort().join(),'wrong cue targets');
          const ink=s=>getComputedStyle(q(s)).fill;
          const lamps=['.beacon-pack-lamp','.beacon-feed-lamp','.beacon-head'];
          const neutral=lamps.map(ink);
          run();expect('feed');check(ink(lamps[0])===neutral[0] && ink(lamps[1])!==neutral[1],'wrong lamp for antenna failure');
          enter('#power','depleted');run();expect('power','feed');
          check(ink(lamps[0])!==neutral[0] && ink(lamps[1])!==neutral[1] && ink(lamps[2])===neutral[2],'dual blocker not represented');
          enter('#antenna','seated');run();expect('power');
          enter('#power','charged');run();expect('pack','base','mast','pulse');
          const ready=route(), delays=['pack','base','mast','pulse'].map(name=>ready.find(a=>(a.effect.target.dataset.trace || 'pulse')===name).effect.getTiming().delay);
          check(delays.every((delay,i)=>!i || delay>delays[i-1]),'ready cue not ordered');
          run();check(route().every(a=>ready.includes(a)),'duplicate submit restarted motion');
          enter('#power','depleted');expect();check(ready.every(a=>a.playState==='idle'),'stale still has pending motion');
          check(lamps.map(ink).join()===neutral.join(),'stale left a checked lamp');
          enter('#power','charged');run();expect('pack','base','mast','pulse');
          check(route().every(a=>!ready.includes(a)),'explicit recheck reused cancelled motion');
        ''')

    def test_proposal_check_focuses_submit_and_receipt_is_announced(self):
        self.journey('patterns/examples/creation-editing.html', '''
          enter('#title-input','Atlas workshop');q('#create').requestSubmit();click('#check');
          check(document.activeElement.id==='submit-proposal','check did not focus submit');
          q('#proposal-submit').requestSubmit();await wait(30);
          check(document.activeElement.id==='proposal-receipt' && q('#proposal-receipt').textContent.includes('WP-01'),'receipt not focused');
          check(q('#proposal-receipt').classList.contains('kdl-receipt-in') || matchMedia('(prefers-reduced-motion: reduce)').matches,'receipt animation missing');''')

    def test_shortlist_button_label_matches_aria_pressed(self):
        self.journey('patterns/examples/resource-management.html', '''
          click('#atlas-collection');const b=q('#atlas-record [data-shortlist]');
          check(b.getAttribute('aria-pressed')==='false' && b.textContent.startsWith('Pin'),'initial label');
          b.click();check(b.getAttribute('aria-pressed')==='true' && b.textContent.startsWith('Unpin'),'pressed label mismatch');
          b.click();check(b.getAttribute('aria-pressed')==='false' && b.textContent.startsWith('Pin'),'restored label mismatch');''')

    def test_digest_setting_persists_and_reads_back(self):
        self.journey('patterns/examples/settings-preferences.html', '''
          const select=q('#digest-preference select');select.value='16:00 UTC';select.dispatchEvent(new Event('change',{bubbles:true}));
          check(q('#digest-preview').textContent==='16:00 UTC' && q('#digest-saved').textContent==='08:00 UTC','preview wrote saved');
          q('#digest-preference').requestSubmit();
          check(q('#digest-saved').textContent==='16:00 UTC' && q('#digest-status').textContent.includes('saved'),'save did not read back');
          click('#reset-digest');check(select.value==='16:00 UTC','reset lost saved value');''')

    def test_kp012_has_one_live_region(self):
        self.journey('patterns/examples/trust-recovery.html', "check(all('#kp-012 [role=status]').length===1,'live regions not consolidated')")

    def test_spinner_only_runs_during_local_check(self):
        self.journey('components/feedback.html', '''
          const spinner=q('#spinner-live'), status=q('#spinner-status');
          check(spinner.hidden && !spinner.getAnimations().length,'spinner runs at rest');
          click('[data-local-check]');
          check(!spinner.hidden && spinner.getAnimations().some(a=>a.playState==='running'),'spinner did not run during loading');
          await wait(1400);
          check(spinner.hidden && status.textContent.includes('Local check complete'),'local check did not complete');''')

    def test_progress_uses_real_disabled_at_completion(self):
        self.journey('components/feedback.html', '''
          const b=q('[data-advance]');for(let i=0;i<3;i++) b.click();
          check(b.disabled && !b.hasAttribute('aria-disabled') && q('#packet-progress').value===3,'progress completion not native disabled');''')

    def test_menu_is_anchored_and_does_not_shift_layout(self):
        self.journey('components/menu.html', '''
          const b=q('[data-menu] [aria-haspopup]'), menu=q('[role=menu]'), page=document.body.scrollHeight;
          b.click();await wait(120);
          const frame=menu.getBoundingClientRect(), anchor=b.getBoundingClientRect();
          check(getComputedStyle(menu).position==='fixed' && frame.top>=0 && frame.bottom<=innerHeight &&
            (frame.top>=anchor.bottom-1 || frame.bottom<=anchor.top+1),'menu not fitted to either side');
          check(document.body.scrollHeight===page,'menu shifted layout');''')

    def test_tabs_change_panel_immediately(self):
        self.journey('components/tabs.html', '''
          click('#station-history-tab');
          check(q('#station-history').hidden===false && q('#station-live').hidden===true,'panel not immediate');
          check(q('#station-history-tab').getAttribute('aria-selected')==='true','selected state missing');''')

    def test_kdpv_timeline_gaps_and_exclusions(self):
        self.journey('extensions/data-visualization/examples/pattern-studies.html', '''
          check(all('#time-series .point').length===3 && all('#time-series .gap').length===2,'timeline did not expose observed points and gaps');
          check(q('#paired-excluded').textContent.includes('2 incomplete pairs excluded'),'excluded pairs not reported');
          check(q('#backlog-excluded').textContent.includes('Birch Cove') && q('#backlog-excluded').textContent.includes('Upper Weir'),'derived backlog exclusions missing');''')

    def test_blueprint_cart_and_logs_clear_empty_states(self):
        self.journey('blueprints/examples/commerce-platform.html', '''
          enter('#supply-query','notebook');check(q('#supply-count').textContent.includes('1 supply'),'count missing');
          enter('#supply-query','absent');check(q('#supply-count').textContent.includes('No supplies'),'empty count missing');
          q('#supply-cart').requestSubmit();await wait(20);
          check(q('#cart-lines').children.length===1 && q('#cart-review').textContent.includes('Nothing purchased'),'cart line missing');''')
        self.journey('blueprints/examples/developer-platform.html', '''
          click('#validate-build');check(!q('#build-log [data-empty]') && q('#build-count').textContent.startsWith('1 validation'),'stale empty entry');
          click('#validate-build');check(q('#build-log').children.length===2,'log count wrong');''')
        self.journey('blueprints/examples/service-automation.html', '''
          click('#route-test button');click('#run-route');
          check(!q('#route-log [data-empty]') && q('#route-count').textContent.startsWith('1 dry test'),'stale empty entry');''')

    def test_kiap_disabled_and_publish_boundary(self):
        self.journey('extensions/intelligence/examples/pattern-studies.html', '''
          click('#next-fragment');click('#next-fragment');
          check(q('#next-fragment').disabled && q('#fragment-count').textContent.includes('Complete'),'fragment control not disabled');
          enter('#artifact-text','Updated brief');check(q('#artifact-status').textContent.includes('Unsaved'),'draft boundary missing');
          click('#save-draft');check(q('#artifact-status').textContent.includes('Saved draft') && q('#publish-edition').disabled,'save/publish boundary missing');
          check(q('#receipt-state').getAttribute('aria-live')==='polite','receipt live region missing');''')

    def test_theme_and_density_on_blueprint(self):
        self.journey('blueprints/examples/commerce-platform.html', '''
          const a=q('#appearance'), d=q('#density');
          a.value='dark';a.dispatchEvent(new Event('change'));d.value='compact';d.dispatchEvent(new Event('change'));
          check(document.documentElement.dataset.theme==='dark' && document.documentElement.dataset.density==='compact','theme/density not applied');''')

    def test_analytical_gap_sentence_follows_route(self):
        self.journey('blueprints/examples/analytical-workspace.html', '''
          const gap=()=>q('#survey-gaps').textContent;
          check(gap()==='2 of 6 selected stations missing.','initial gap');
          enter('#survey-route','Coastal','change');
          check(gap()==='1 of 3 selected stations missing.','coastal gap');
          enter('#survey-route','Inland','change');
          check(gap()==='1 of 3 selected stations missing.','inland gap');''')

    def test_dialog_and_drawer_close_immediately_and_restore_focus(self):
        self.journey('components/dialog.html', '''
          const trigger=q('[data-open="discard-dialog"]'), dialog=q('#discard-dialog');
          trigger.focus();trigger.click();await wait(260);
          check(dialog.open,'dialog did not open');
          click('#discard-dialog button[value="cancel"]');
          check(!dialog.open && document.activeElement===trigger && dialog.returnValue==='cancel','dialog did not close natively');''')
        self.journey('components/drawer.html', '''
          const trigger=q('[data-open="queue-drawer"]'), dialog=q('#queue-drawer');
          trigger.focus();trigger.click();await wait(260);
          check(dialog.open,'drawer did not open');
          click('#queue-drawer button');
          check(!dialog.open && document.activeElement===trigger,'drawer did not close natively');''')

    def test_popover_close_immediately(self):
        self.journey('components/popover.html', '''
          const open=q('button[popovertarget="lag-unit"]:not([popovertargetaction])'), panel=q('#lag-unit');
          open.click();await wait(260);check(panel.matches(':popover-open'),'popover did not open');
          q('#lag-unit [popovertargetaction="hide"]').click();
          check(!panel.matches(':popover-open'),'popover did not close natively');''')

    def test_reduced_motion_closes_dialog_and_popover_immediately(self):
        self.journey('components/dialog.html', '''
          const dialog=q('#discard-dialog');q('[data-open="discard-dialog"]').click();
          click('#discard-dialog button[value="cancel"]');
          check(!dialog.open,'dialog should close immediately with reduced motion');''', '--force-prefers-reduced-motion')
        self.journey('components/popover.html', '''
          const panel=q('#lag-unit');q('button[popovertarget="lag-unit"]:not([popovertargetaction])').click();
          q('#lag-unit [popovertargetaction="hide"]').click();
          check(!panel.matches(':popover-open'),'popover should close immediately with reduced motion');''', '--force-prefers-reduced-motion')

    def test_ridge_pause_retains_clear_state_and_reset_restores_still(self):
        self.journey('labs/ridge-observatory/index.html', '''
          const panel=q('.ridge-panel'), stage=q('.ridge-stage'), toggle='[data-ambience-toggle]', text=()=>q('[role=status]').textContent;
          const weather=()=>q('.ridge-weather').getAnimations({subtree:true});
          const still=()=>check(!weather().length && getComputedStyle(q('.ridge-weather')).opacity==='0','weather visible at rest');
          stage.scrollIntoView({block:'center'});await wait(80);
          still();click(toggle);const playing=weather();
          check(playing.length===3 && text().startsWith('Ambience playing.'),'weather did not start explicitly');
          click('[data-clear=left]');click(toggle);
          check(text()==='Ambience paused. Left pane: clear. Right pane: veiled.','pause discarded clear state');
          check(weather().every(a=>playing.includes(a) && a.playState==='paused'),'pause restarted or removed weather');
          await wait(160);check(weather().every(a=>getComputedStyle(a.effect.target).animationPlayState==='paused'),'pause did not persist');
          click(toggle);check(weather().every(a=>playing.includes(a) && a.playState==='running'),'resume replaced weather');
          click('[data-static]');still();check(text().includes('Static view. Left pane: clear.'),'static preference lost pane state');
          click('[data-clear=right]');click('[data-reset]');still();
          check(q('[data-static]').checked && panel.dataset.left==='veiled' && panel.dataset.right==='veiled','reset changed preference or lost default panes');
          click('[data-static]');still();check(text().startsWith('Ambience off.'),'exiting static resumed silently');
        ''')

    def test_ridge_reduced_view_keeps_button_and_swipe_equivalent(self):
        self.journey('labs/ridge-observatory/index.html', '''
          const stage=q('.ridge-stage'), status=q('[role=status]');
          const read=()=>[status.textContent,...all('[data-blade]').map(e=>getComputedStyle(e.parentElement).transform)].join('|');
          const pointer=(target,type,x,id=1,primary=true,y=10)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,isPrimary:primary,clientX:x,clientY:y}));
          const clear=(side)=>click(`[data-clear=${side}]`), reset=()=>click('[data-reset]');
          const swipe=(pane)=>{pointer(pane,'pointerdown',10);pointer(pane,'pointerup',48)};
          check(matchMedia('(prefers-reduced-motion: reduce)').matches,'missing reduced-motion emulation');
          click('[data-ambience-toggle]');check(getComputedStyle(q('.ridge-weather')).opacity==='0','clicked through system preference');
          for(const side of ['left','right']) {
            const pane=q(`[data-pane=${side}]`);
            clear(side);const byButton=read();
            check(byButton.includes(`${side==='left'?'Left':'Right'} pane: clear`) && !stage.getAnimations({subtree:true}).length,'clear unavailable in reduced motion');
            reset();const atRest=read();
            pointer(pane,'pointerdown',10);pointer(pane,'pointercancel',28);pointer(pane,'pointerup',48);
            pointer(pane,'pointerdown',10);pointer(pane,'pointerdown',20,2,false);pointer(pane,'pointerup',48);
            pointer(pane,'pointerdown',10);pointer(pane,'pointermove',35,1,true,41);pointer(pane,'pointerup',48);
            check(read()===atRest,'cancelled, multipointer or vertical gesture committed');
            swipe(pane);check(read()===byButton,'swipe diverged from button');reset();
          }
          q('.ridge-stage svg').remove();clear('left');check(status.textContent.includes('Left pane: clear'),'clear depends on SVG');
        ''', '--force-prefers-reduced-motion')
