import hashlib
import importlib.machinery
import importlib.util
import json
import os
import stat
import subprocess
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch


def load(name):
    loader = importlib.machinery.SourceFileLoader(name, str(Path(__file__).with_name(name)))
    spec = importlib.util.spec_from_loader(name, loader)
    module = importlib.util.module_from_spec(spec)
    loader.exec_module(module)
    return module


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.release = load("doin-release")
        self.base = self.root / "approved.yaml"
        self.base.write_text("services: {app: {build: .}}\n")
        self.manager = self.release.ReleaseManager(self.root, self.base)
        self.active = None
        self.failures = {}
        self.removed = []
        self.images = {}
        self.switches = []
        for name, replacement in {
            "check_space": lambda: None,
            "pull": self.pull,
            "activate": self.activate,
            "remove": self.removed.append,
        }.items():
            mock = patch.object(self.manager, name, replacement)
            mock.start()
            self.addCleanup(mock.stop)
        self.first = {"revision": "a" * 40, "image": "baseline", "image_id": "sha256:" + "a" * 64,
                      "compose": self.base.read_text()}
        self.manager.save({"sequence": 0, "current": self.first, "previous": None, "pending": None})
        self.active = self.first

    def pull(self, sequence, revision, digest, compose):
        image = self.release.REGISTRY + "@" + digest
        if self.images.get(digest) != (revision, sequence, hashlib.sha256(compose.encode()).hexdigest()):
            raise self.release.ReleaseError("wrong metadata")
        return {"revision": revision, "image": image, "image_id": digest, "compose": compose}

    def activate(self, release):
        self.active = release
        self.switches.append(release)
        if release["revision"] in self.failures:
            raise self.release.ReleaseError(self.failures[release["revision"]])

    def deploy(self, seq, char):
        digest = "sha256:" + char * 64
        revision = char * 40
        self.images[digest] = (revision, seq, hashlib.sha256(self.base.read_bytes()).hexdigest())
        self.manager.execute(("deploy", str(seq), revision, digest))

    def test_success_and_stale(self):
        self.deploy(8, "b")
        self.deploy(12, "c")
        self.assertEqual(self.manager.read()["sequence"], 12)
        self.assertEqual(self.manager.read()["previous"]["revision"], "b" * 40)
        self.assertEqual(self.removed, ["baseline"])
        for seq in [8, 12]:
            with self.assertRaisesRegex(self.release.ReleaseError, "stale"):
                self.deploy(seq, "d")
        self.assertEqual(len(self.switches), 2)

    def test_adopted_run_ten_blocks_first_deploy_from_run_two(self):
        self.manager.state_file.unlink()
        with patch.object(self.manager, "running_image", return_value=self.first["image_id"]), patch.object(
            self.manager, "docker"
        ), patch.object(self.release, "verify_endpoints"):
            self.manager.execute(("adopt", self.first["revision"], "10"))
        self.assertEqual(self.manager.read()["sequence"], 10)
        for seq in (2, 10):
            with self.assertRaisesRegex(self.release.ReleaseError, "stale"):
                self.deploy(seq, "b")
        self.assertEqual(self.switches, [])
        self.deploy(11, "c")
        self.assertEqual(self.manager.read()["sequence"], 11)

    def test_failed_health_readiness_and_start_restore_matching_configuration(self):
        for i, failure in enumerate(["health", "readiness", "start failure"], start=1):
            self.base.write_text(f"# candidate config {i}\n")
            self.failures["b" * 40] = failure
            with self.assertRaisesRegex(self.release.ReleaseError, "restored"):
                self.deploy(i, "b")
            self.assertEqual(self.active, self.first)
            self.assertEqual(self.manager.read()["sequence"], 0)
            self.assertIsNone(self.manager.read()["pending"])
        self.assertEqual(len(self.switches), 6)

    def test_failed_rollback_keeps_recovery_record(self):
        self.failures = {"b" * 40: "candidate", self.first["revision"]: "rollback"}
        with self.assertRaisesRegex(self.release.ReleaseError, "rollback failed"):
            self.deploy(1, "b")
        self.assertIsNotNone(self.manager.read()["pending"])
        self.failures.clear()
        self.manager.execute(("recover",))
        self.assertEqual(self.active, self.first)
        self.assertIsNone(self.manager.read()["pending"])

    def test_concurrent_attempt_fails_without_changing_state(self):
        with self.manager.lock():
            with self.assertRaisesRegex(self.release.ReleaseError, "busy"):
                self.deploy(1, "b")
        self.assertEqual(self.manager.read()["sequence"], 0)
        self.assertEqual(self.switches, [])

    def test_manual_rollback_keeps_successful_sequence_floor(self):
        self.deploy(2, "b")
        self.manager.execute(("rollback",))
        self.assertEqual(self.active, self.first)
        with self.assertRaisesRegex(self.release.ReleaseError, "stale"):
            self.deploy(1, "c")

    def test_invalid_remote_command_has_no_access_to_operator_actions(self):
        for line in ["recover\n", "rollback\n", "deploy 01 " + "a" * 40 + " sha256:" + "a" * 64 + "\n",
                     "deploy 1 " + "a" * 40 + " sha256:" + "a" * 64 + "; id\n"]:
            with self.assertRaises(self.release.ReleaseError):
                self.release.remote_command(line)
        self.assertEqual(self.release.remote_command("deploy 1 " + "a" * 40 + " sha256:" + "a" * 64 + "\n")[1], "1")

    def test_pull_requires_revision_sequence_and_configuration_labels(self):
        revision, digest = "b" * 40, "sha256:" + "b" * 64
        compose = self.base.read_text()
        checksum = hashlib.sha256(compose.encode()).hexdigest()
        expected = (revision, "21", checksum)
        for labels in [("c" * 40, "21", checksum), (revision, "19", checksum), (revision, "21", "0" * 64), expected]:
            with patch.object(self.manager, "docker", side_effect=[None, " ".join((digest, *labels))]):
                if labels == expected:
                    self.assertEqual(self.release.ReleaseManager.pull(self.manager, 21, revision, digest, compose)["image_id"], digest)
                else:
                    with self.assertRaisesRegex(self.release.ReleaseError, "checksum mismatch"):
                        self.release.ReleaseManager.pull(self.manager, 21, revision, digest, compose)

    def test_failed_promotion_write_restores_previous(self):
        save = self.manager.save

        def simulated_save(state):
            if state["sequence"] == 2:
                raise OSError("simulated state write failure")
            save(state)

        with patch.object(self.manager, "save", simulated_save):
            with self.assertRaisesRegex(self.release.ReleaseError, "restored"):
                self.deploy(2, "b")
        self.assertEqual(self.active, self.first)
        self.assertEqual(self.manager.read()["sequence"], 0)

    def test_post_replace_sync_failure_and_interrupted_recovery_preserve_rollback(self):
        real_sync = os.fsync
        fault_injected = False

        def fail_promotion_sync(fd):
            nonlocal fault_injected
            if stat.S_ISDIR(os.fstat(fd).st_mode) and not fault_injected:
                if json.loads(self.manager.state_file.read_text())["sequence"] == 2:
                    fault_injected = True
                    raise OSError("directory sync failed after replacing state.json")
            real_sync(fd)

        self.failures[self.first["revision"]] = "rollback unavailable"
        with patch.object(os, "fsync", fail_promotion_sync):
            with self.assertRaisesRegex(self.release.ReleaseError, "rollback failed"):
                self.deploy(2, "b")
        self.assertTrue(fault_injected)
        self.assertEqual(json.loads(self.manager.state_file.read_text())["sequence"], 2)
        restarted = self.release.ReleaseManager(self.root, self.base)
        self.assertEqual(restarted.read()["current"], self.first)
        self.assertIsNotNone(restarted.read()["pending"])
        self.assertEqual(self.removed, [])

        with patch.object(restarted, "activate", side_effect=KeyboardInterrupt):
            with self.assertRaises(KeyboardInterrupt):
                restarted.execute(("recover",))
        self.assertEqual(restarted.read()["current"], self.first)
        self.assertIsNotNone(restarted.read()["pending"])

        self.failures.clear()
        with patch.object(restarted, "activate", side_effect=self.activate), patch.object(
            restarted, "remove", side_effect=self.removed.append
        ):
            restarted.execute(("recover",))
        self.assertEqual(self.active, self.first)
        self.assertEqual(restarted.read()["sequence"], 0)
        self.assertIsNone(restarted.read()["pending"])
        self.assertEqual(self.removed, [self.release.REGISTRY + "@sha256:" + "b" * 64])

    def test_probe_deadline_releases_lock_when_readiness_body_trickles(self):
        started = threading.Event()

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_args):
                pass

            def do_GET(self):
                body = b'{"status":"ready"}' if self.path == "/api/ready" else b'{"status":"ok"}'
                self.send_response(200)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                if self.path != "/api/ready":
                    self.wfile.write(body)
                    return
                try:
                    for byte in body:
                        self.wfile.write(bytes([byte]))
                        started.set()
                        time.sleep(0.15)
                except (BrokenPipeError, ConnectionResetError):
                    pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            connection = self.release.http.client.HTTPConnection
            try:
                begin = time.monotonic()
                with patch.object(self.release, "PROBE_TIMEOUT", 0.5, create=True), patch.object(
                    self.release.http.client, "HTTPConnection",
                    side_effect=lambda host, _port, **opts: connection(host, server.server_port, **opts),
                ):
                    with self.assertRaisesRegex(self.release.ReleaseError, "Readiness check failed"):
                        with self.manager.lock():
                            self.release.verify_endpoints()
                self.assertTrue(started.is_set())
                self.assertLess(time.monotonic() - begin, 2)
                with self.manager.lock():
                    self.assertEqual(self.manager.read()["sequence"], 0)
            finally:
                server.shutdown()
                thread.join()

    def test_disk_check_uses_the_daemon_data_filesystem_and_rejects_low_space(self):
        with patch.object(self.manager, "docker", return_value="/var/lib/mock-docker"), patch.object(
            self.release.shutil, "disk_usage", return_value=SimpleNamespace(free=1024**3 - 1)
        ) as usage:
            with self.assertRaisesRegex(self.release.ReleaseError, "at least 1 GiB"):
                self.release.ReleaseManager.check_space(self.manager)
        usage.assert_called_once_with("/var/lib/mock-docker")


class CiGateTests(unittest.TestCase):
    def test_only_approved_successful_master_push_provides_exact_revision(self):
        gate = load("ci-revision")
        repo = {"full_name": gate.REPOSITORY}
        run = {"head_repository": repo, "head_branch": "master", "event": "push", "status": "completed",
               "conclusion": "success", "workflow_id": 19, "run_number": 21, "head_sha": "b" * 40}
        event = {"action": "completed", "repository": repo, "workflow_run": run}
        self.assertEqual(gate.eligible_revision(event, 19), (21, "b" * 40))
        for change in [{"event": "pull_request"}, {"head_branch": "feature"}, {"workflow_id": 20},
                       {"conclusion": "failure"}, {"status": "in_progress"}, {"head_sha": "master"},
                       {"run_number": 0}, {"head_repository": {"full_name": "other/fork"}}]:
            with self.assertRaises(ValueError):
                gate.eligible_revision(dict(event, workflow_run=dict(run, **change)), 19)

    def test_image_builder_uses_only_the_tested_commit_and_returns_the_build_digest(self):
        gate = load("ci-revision")
        repo = {"full_name": gate.REPOSITORY}
        revision, digest = "b" * 40, "sha256:" + "c" * 64
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            event = root / "event.json"
            event.write_text(json.dumps({"action": "completed", "repository": repo, "workflow_run": {
                "head_repository": repo, "head_branch": "master", "event": "push", "status": "completed",
                "conclusion": "success", "workflow_id": 19, "run_number": 21, "head_sha": revision,
            }}))
            fake_git = root / "git"
            fake_git.write_text('''#!/bin/bash
set -eu
case "$1" in
    rev-parse) printf '%s\\n' "$CHECKOUT_SHA" ;;
    show) [[ $2 == "$EXPECTED_SHA:compose.yaml" ]]; printf 'approved compose\\n' ;;
    archive) [[ $3 == "$EXPECTED_SHA" ]]; printf 'revision archive\\n' ;;
    *) exit 2 ;;
esac
''')
            fake_docker = root / "docker"
            fake_docker.write_text('''#!/usr/bin/python3
import json, os, sys
from pathlib import Path
assert sys.stdin.read() == "revision archive\\n"
Path(os.environ["BUILD_ARGS"]).write_text(json.dumps(sys.argv[1:]))
Path(sys.argv[sys.argv.index("--metadata-file") + 1]).write_text(json.dumps({
    "containerimage.digest": os.environ["EXPECTED_DIGEST"]
}))
''')
            for script in [fake_git, fake_docker]:
                script.chmod(0o700)
            build_args = root / "build-args.json"
            env = dict(os.environ, PATH=f"{root}:/usr/bin:/bin", CHECKOUT_SHA="a" * 40, EXPECTED_SHA=revision,
                       EXPECTED_DIGEST=digest, GITHUB_EVENT_NAME="workflow_run", GITHUB_EVENT_PATH=str(event),
                       BUILD_ARGS=str(build_args))
            command = ["/bin/bash", str(Path(__file__).with_name("ci-image")), "19", "linux/amd64"]
            rejected = subprocess.run(command, cwd=root, env=env, capture_output=True, text=True)
            self.assertIn("differs", rejected.stderr)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertFalse(build_args.exists())
            verified = subprocess.run(command, cwd=root, env=dict(env, CHECKOUT_SHA=revision),
                                      capture_output=True, text=True, check=True)
            self.assertEqual(verified.stdout.split(), ["21", revision, digest])
            arguments = json.loads(build_args.read_text())
            self.assertIn(f"{gate.REPOSITORY}:{revision}", arguments[arguments.index("--tag") + 1])
            for label in [f"org.opencontainers.image.revision={revision}", "io.doin.ci-run-number=21",
                          "io.doin.compose-sha256=" + hashlib.sha256(b"approved compose\n").hexdigest()]:
                self.assertIn(label, arguments)
