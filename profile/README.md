# OpenRTMP

**Modern RTMP infrastructure for developers and stream operators.**

Build with a Rust RTMP/RTMPS and Enhanced RTMP protocol library, or deploy a private RTMP server
with stream keys, REST API, live statistics, and a browser control panel.

<table>
<tr>
<td width="50%">

![librtmp2-server-panel dashboard: a stream expanded showing publish/play URLs and live bitrate, codec, resolution, FPS, publisher and per-player RTT and player-count stats](assets/dashboard-demo.png)

_[`librtmp2-server-panel`](https://github.com/OpenRTMP/librtmp2-server-panel) — create a stream, get
publish/play URLs and keys, and watch live stats._

</td>
<td width="50%">

![librtmp2-server demo: starting the server, then curl against the real HTTP API — health check, creating a stream, and reading its stats before and after a publisher connects](assets/server-demo.png)

_[`librtmp2-server`](https://github.com/OpenRTMP/librtmp2-server) — start the server, then drive it
with `curl`: health check, create a stream, read its stats._

</td>
</tr>
</table>

Both are real local sessions against a running librtmp2-server with sample data.

[![Website](https://img.shields.io/badge/website-openrtmp.org-ff5c35)](https://openrtmp.org/)
[![Status](https://img.shields.io/badge/status-active%20alpha-red)](https://openrtmp.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](https://opensource.org/license/mit)

[Website](https://openrtmp.org/) · [Five-minute Docker quickstart](https://openrtmp.org/quickstart/)
· [Guides](https://openrtmp.org/guides/) · [Documentation](https://openrtmp.org/docs/) ·
[Community](https://github.com/OpenRTMP/community) ·
[Issues](https://github.com/OpenRTMP/community/issues) ·
[Discussions](https://github.com/OpenRTMP/community/discussions) ·
[Contributing](https://github.com/OpenRTMP/.github/blob/main/CONTRIBUTING.md)

> **Project status:** OpenRTMP is active alpha software. It is suitable for development, evaluation,
> protocol work, and deployments that have been tested against their exact clients and recovery
> requirements. Pin versions and validate the complete workflow before critical production use.

## OpenRTMP at a glance

**OpenRTMP is the umbrella project.** The repository names below are the implementation components
behind one RTMP-focused ecosystem.

![OpenRTMP architecture: OBS, FFmpeg and other apps publish to the OpenRTMP Server (librtmp2-server), which serves RTMP and RTMPS players and is built on the OpenRTMP Protocol Library (librtmp2). The OpenRTMP Control Panel (librtmp2-server-panel) manages the server over its REST API, and OpenRTMP Packages distributes the library as native packages.](assets/architecture.png)

Use the complete stack when you want a self-hosted RTMP service, or adopt only the library/server
component your application needs.

## Choose your path

| I want to…                                                       | Start here                                                                                            |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Build a custom RTMP server, client, relay, plugin, or gateway    | [OpenRTMP Protocol Library (`librtmp2`)](https://github.com/OpenRTMP/librtmp2)                        |
| Run a private RTMP/RTMPS endpoint with keys, API, and statistics | [OpenRTMP Server (`librtmp2-server`)](https://github.com/OpenRTMP/librtmp2-server)                    |
| Manage streams and view live statistics in a browser             | [OpenRTMP Control Panel (`librtmp2-server-panel`)](https://github.com/OpenRTMP/librtmp2-server-panel) |
| Report a bug or request a feature                                | [OpenRTMP Community Issues](https://github.com/OpenRTMP/community/issues/new/choose)                  |
| Ask a question or discuss an idea                                | [OpenRTMP Community Discussions](https://github.com/OpenRTMP/community/discussions)                   |
| Evaluate the complete stack with Docker and OBS                  | [Five-minute quickstart](https://openrtmp.org/quickstart/)                                            |
| Understand current protocol limitations                          | [`librtmp2` implementation status](https://github.com/OpenRTMP/librtmp2#implementation-status)        |
| Compare OpenRTMP with nginx-rtmp                                 | [OpenRTMP vs nginx-rtmp](https://openrtmp.org/guides/openrtmp-vs-nginx-rtmp/)                         |

## Try the complete stack

The standalone Compose stack pulls published server, panel, and Redis images. You don't need to
clone or build `librtmp2` or `librtmp2-server`; clone the panel repository only to get its
`compose.quickstart.yml`.

```bash
git clone https://github.com/OpenRTMP/librtmp2-server-panel.git
cd librtmp2-server-panel

# Generate the required API token, panel password, and session secret
# as shown in the full quickstart, then:
docker compose -f compose.quickstart.yml up -d
```

- Panel: `http://localhost:8000`
- API health: `http://localhost:8080/api/v1/health`
- RTMP: `rtmp://localhost:1935/live`

Follow the [complete quickstart](https://openrtmp.org/quickstart/) for copy-and-paste secret
generation, OBS setup, health checks, troubleshooting, and the internet-facing deployment checklist.

## Projects

### OpenRTMP Protocol Library — [`librtmp2`](https://github.com/OpenRTMP/librtmp2)

A Rust protocol library for RTMP/RTMPS session handling, publish/play relay primitives, AMF,
chunking, parser modules for Enhanced RTMP structures, and a C-compatible FFI.

Use it when your application owns authentication, storage, routing, transcoding, recording, or other
media policy.

### OpenRTMP Server — [`librtmp2-server`](https://github.com/OpenRTMP/librtmp2-server)

A focused RTMP/RTMPS application layer built on `librtmp2`:

- SQLite-backed stream registry
- Per-stream publish, play, and statistics keys
- Bearer-authenticated REST API
- JSON statistics
- nginx-rtmp-compatible XML statistics
- Optional RTMPS listener alongside plaintext RTMP
- Published multi-architecture Docker images

The current server does **not** aim to provide nginx-rtmp feature parity for HLS, recording, `exec`,
push relay, or every nginx directive.

### OpenRTMP Control Panel — [`librtmp2-server-panel`](https://github.com/OpenRTMP/librtmp2-server-panel)

A Flask web UI for creating and deleting streams, copying publish/play/statistics URLs, and
monitoring live bitrate, codec, resolution, frame rate, RTT, uptime, publishers, and players.

### OpenRTMP Packages — [`packages`](https://github.com/OpenRTMP/packages)

Signed native packages of `librtmp2` for Debian, Ubuntu, Alpine, Fedora, Enterprise Linux, openSUSE,
and Arch Linux, a Homebrew tap, and the automation that builds them. Windows packages are built from
the first `librtmp2` release with native Windows support onward. The server and panel ship as Docker
images.

## Enhanced RTMP and codec support

OpenRTMP works on modern codec and Enhanced RTMP workflows, including HEVC, AV1, and Opus
signaling/passthrough where supported by the complete sender/server/player chain.

Protocol parser support, opaque media relay, and fully integrated session negotiation are different
levels of implementation. The
[`librtmp2` implementation status](https://github.com/OpenRTMP/librtmp2#implementation-status) is
the code-accurate source of truth for what is complete, partial, parser-only, or not yet wired into
the default live path.

## Good fit today

- Private RTMP/RTMPS ingest and playback
- Custom Rust or FFI-based RTMP applications
- OBS and FFmpeg interoperability work
- Stream-key and statistics integrations
- nginx-compatible monitoring migrations
- Enhanced RTMP research and implementation
- Parser, fuzzing, and network-safety contributions

Consider a broader media platform when you need a turnkey viewer website, built-in HLS, recording,
transcoding, push relay, or many non-RTMP protocols.

## Community and contributing

Use [OpenRTMP Community Issues](https://github.com/OpenRTMP/community/issues/new/choose) for
reproducible bugs, feature requests, documentation/package problems, and interoperability reports.
Use [OpenRTMP Community Discussions](https://github.com/OpenRTMP/community/discussions) for setup
help, usage questions, ideas, and design discussion.

Contributions are welcome across protocol code, server behavior, the panel, documentation,
interoperability tests, fuzzing, and deployment examples.

1. Read the organization-wide
   [contributing guide](https://github.com/OpenRTMP/.github/blob/main/CONTRIBUTING.md).
2. Start or find the central community issue/discussion when coordination is needed.
3. Choose the source repository that owns the implementation.
4. Open the pull request in that source repository and link the central tracking issue when
   applicable.
5. Include tests and exact reproduction steps for behavioral changes.

See the public [roadmap](https://github.com/OpenRTMP/.github/blob/main/ROADMAP.md) for current
priorities and the [support guide](https://github.com/OpenRTMP/.github/blob/main/SUPPORT.md) for
reporting and support guidance.

## Security

Do not publish security-sensitive details in a public issue or discussion. Follow the organization
[security policy](https://github.com/OpenRTMP/.github/blob/main/SECURITY.md).

## License

OpenRTMP projects are released under the MIT License unless a repository states otherwise.
