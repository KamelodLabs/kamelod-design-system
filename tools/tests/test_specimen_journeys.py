"""Run the shipped specimens in Chromium; set CHROME_BIN on nonstandard installs."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
CHROME = os.getenv('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium') or str(Path(os.getenv('PROGRAMFILES', '')) / 'Google/Chrome/Application/chrome.exe')


@unittest.skipUnless(Path(CHROME).is_file(), 'Chromium unavailable')
class SpecimenJourneys(unittest.TestCase):
    def journey(self, path, script):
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
            result = subprocess.run([CHROME, '--headless', '--disable-gpu', '--allow-file-access-from-files', '--no-first-run', f'--user-data-dir={tmp}/profile', '--virtual-time-budget=15000', '--dump-dom', page.as_uri()], capture_output=True, timeout=40)
            self.assertIn(b'<body>JOURNEY PASSED</body>', result.stdout.replace(b'\r', b''), result.stdout[-500:])

    def test_approval_is_not_execution_and_decline_is_not_restore(self):
        self.journey('extensions/intelligence/examples/approval.html', '''
          const step=k=>click(`[data-step=${k}]`), count=()=>all('[data-approval] li').filter(r=>r.textContent.endsWith('Archived')).length;
          step('execute');check(count()===0,'executed without approval');step('approve');check(count()===0,'approval archived');step('decline');step('restart');step('approve');step('execute');step('decline');step('restart');check(count()===3,'archive lost');step('restore');check(count()===0 && !q('[data-step=approve]').disabled,'restore failed')''')

    def test_revision_guard_clears_on_restore_and_save(self):
        self.journey('patterns/examples/creation-editing.html', '''
          const guarded=()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}));
          enter('#title-input','Atlas');q('#create').requestSubmit();enter('#revision','Origin');check(guarded(),'dirty exit allowed');click('#restore');check(!guarded() && q('#revision').value==='Atlas','restore');enter('#revision','New title');q('#edit').requestSubmit();check(!guarded() && q('#saved').textContent==='New title','save')''')

    def test_static_alert_offers_no_phantom_retry(self):
        self.journey('components/feedback.html', "check(!/retry|review the example field/i.test(q('.alert.danger').textContent),'missing recovery control')")

    def test_shell_link_names_its_destination(self):
        self.journey('components/application-shell.html', "const link=q('[href=\"#shell-main\"]');check(link.textContent===q('#shell-main h3').textContent,'wrong destination')")

    def test_project_filter_and_clear(self):
        self.journey('components/input-field.html', "enter('#search-project','ORig');check(all('[data-results] li:not([hidden])').map(x=>x.textContent).join()==='Origin','filter');enter('#search-project','absent');check(!q('[data-results] li:not([hidden])'),'empty');click('[data-clear]');check(all('[data-results] li:not([hidden])').length===3,'clear')")

    def test_multiline_preview_preserves_whitespace(self):
        self.journey('components/text-area.html', r"for(const v of ['  first\nsecond  ',' \n ','']){enter('textarea',v,'change');check(q('[data-preview]').textContent===`Description: ${v||'empty'}.`,'lost whitespace')}check(getComputedStyle(q('[data-preview]')).whiteSpace==='pre-wrap','collapsed visually')")

    def test_toast_replaces_deadline_and_dismisses(self):
        self.journey('components/feedback.html', "const show=()=>click('[data-toast]'), text=()=>q('[data-toast-output]').textContent;show();const first=text();await wait(4000);show();await wait(2500);check(text() && text()!==first,'stale timer or repeated message');await wait(4000);check(!text(),'never expired');show();click('[data-dismiss-toast]');check(!text() && q('[data-dismiss-toast]').hidden,'dismiss')")

    def test_period_and_digest_initial_and_changed_selection(self):
        for page in ['dashboard-overview','settings-preferences']:
            with self.subTest(page=page):
                self.journey(f'patterns/examples/{page}.html', "const verify=()=>{const selected=all('[aria-pressed=true][data-result]');check(selected.length===1 && selected[0].dataset.result===q('[data-choice] [role=status]').textContent,'selection mismatch');check(q('[data-result][aria-pressed=false]'),'missing inactive state')};verify();click('[data-result][aria-pressed=false]');verify()")
