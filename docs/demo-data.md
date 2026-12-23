# Synthetic demo inventory — 2026-12-23

The demo contains 10,000 entirely synthetic registrations. The fleet mix, edition distribution, hardware count, check-in ages, patch adoption, certificates and compliance values are illustrative, not telemetry, market share or a representation of a real organization. Check-in and enrollment dates are generated relative to the session; OS versions and patch availability are based on the reference snapshot below.

- Windows 11: 24H2, 25H2, 26H2, legacy 23H2 Enterprise and a smaller 26H1 cohort restricted to appropriate new ARM64 Surface hardware. Includes December monthly, Hotpatch, out-of-band and earlier builds. The authoritative classification is the app's generated Windows reference.
- Apple: iOS/iPadOS and macOS 27.3.1 (December 21), 27.3 (December 14), and earlier branches. macOS Tahoe 26.7.5 (December 21) is included in the older Intel Mac cohort. Older Intel Macs remain on the 26 branch; newer Apple devices are represented without invented hardware identifiers.
- Android: Android 17 alongside 16 and 15, with December 1 and 5 patch levels and older or missing levels. Android bulletin patch levels do not establish device-specific OEM availability; adoption is illustrative.
- Linux: Ubuntu 26.04.1 LTS, 24.04.5 LTS and older LTS releases alongside RHEL 9/10. RHEL lifecycle remains unassessed by the app.
- A small fraction of registrations intentionally have missing inventory information, stale check-ins, expired or soon-expiring management certificates and reported mobile integrity issues.

Reference sources reviewed on 2026-12-23 (Windows and Android December baseline unchanged):
- [Microsoft Windows 11 release information](https://learn.microsoft.com/windows/release-health/windows11-release-information)
- [Apple security releases](https://support.apple.com/en-us/100100)
- [Android security bulletins](https://source.android.com/docs/security/bulletin)
- [Ubuntu release cycle](https://ubuntu.com/about/release-cycle)
- [Microsoft Intune supported operating systems and browsers](https://learn.microsoft.com/mem/intune/fundamentals/supported-devices-browsers)

Real customer inventory is not used.

The 10,000-registration interactive demo retains all platform templates and scales the shared user pool to preserve examples of multi-device ownership. Developer performance fixtures can call `createDemoInventory(15462)` to retain the larger synthetic workload; imported inventory is not sampled or capped by this demo setting.
