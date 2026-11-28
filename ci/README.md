# CI checks

`ci/check.py` is a standard-library, cross-platform gate. Run it from the repository root:

```
python ci/check.py
```

It executes, in order:

1. `python tools/kdl.py transform --check`
2. `python tools/kdl.py dist-build --check`
3. `python tools/kdl.py validate`
4. `python tools/kdl.py integrity`
5. `python -m unittest discover -s tools/tests -v`
6. `python tools/kdl.py release-check`

`release-check` exit 2 with status `unverified` is accepted because the release is not authorized. Exit 0 is accepted only when `release-accepted` is true. Any other exit fails the gate.

The script prints one line per step and the tail of failing output. It does not leave repository files modified and does not install dependencies. `dist-build --check` uses temporary staging under `dist/.build` and removes it before exit.

Any CI system can run `python ci/check.py`. The included GitHub Actions workflow (`.github/workflows/ci.yml`) installs `tools/requirements.txt` first, runs this gate, then installs the local package and verifies the `kdl` console script.

Exit 0 means every automated step was accepted. It does not mean the release is accepted, and it does not replace manual, visual or assistive evidence.
