# Intune Device Inventory export data model

This document defines how the Analyzer interprets the native **Devices with inventory** export from Microsoft Intune.

## Input contract

The primary input is the ZIP file downloaded from Intune. The Analyzer must decompress and parse it **entirely in the browser**. Device inventory data must never be transmitted to a server.

The Analyzer recognizes the native inventory export schema. All repository fixtures and demo records are synthetic; no customer inventory files, records, identifying values or statistics are stored in the published source tree.

## Design principles

1. Preserve the original row so technical detail is never lost.
2. Normalize values into a stable internal model before dashboards consume them.
3. Keep source data separate from derived/device-intelligence values.
4. Treat Windows, Android, iOS, iPadOS, macOS and Linux as first-class platforms.
5. Missing values are `null`; they must not silently become false, zero or `Unknown`.
6. UI labels may be friendly, but raw source values remain available on device detail pages.
7. Device Intelligence enrichments must record whether a value was mapped or inferred.

## Internal Device model

```ts
interface Device {
  identity: {
    intuneDeviceId: string | null;
    entraDeviceId: string | null;
    deviceName: string | null;
    serialNumber: string | null;
    managementName: string | null;
  };

  platform: {
    sourceOS: string | null;
    family: 'windows' | 'android' | 'ios' | 'ipados' | 'macos' | 'linux' | 'unknown';
    versionRaw: string | null;
    versionDisplay: string | null;
    build: string | null;
    securityPatchLevel: string | null;
    skuFamily: string | null;
  };

  hardware: {
    manufacturerRaw: string | null;
    manufacturerDisplay: string | null;
    modelRaw: string | null;
    modelDisplay: string | null;
    productName: string | null;
    processorArchitecture: string | null;
    biosVersion: string | null;
    tpmManufacturerId: string | null;
    tpmManufacturerVersion: string | null;
    totalStorageBytes: number | null;
    freeStorageBytes: number | null;
  };

  user: {
    userId: string | null;
    upn: string | null;
    email: string | null;
    displayName: string | null;
  };

  management: {
    managedBy: string | null;
    ownership: string | null;
    joinType: string | null;
    deviceState: string | null;
    category: string | null;
    intuneRegistered: boolean | null;
    entraRegistered: boolean | null;
    supervised: boolean | null;
    enrollmentDate: string | null;
    lastCheckIn: string | null;
    managementCertificateExpiration: string | null;
  };

  security: {
    compliance: string | null;
    complianceGracePeriodExpiration: string | null;
    encrypted: boolean | null;
    jailbroken: boolean | null;
  };

  network: {
    wifiMac: string | null;
    ethernetMac: string | null;
    wifiIPv4Address: string | null;
    wifiSubnetId: string | null;
  };

  cellular: {
    imei: string | null;
    meid: string | null;
    iccid: string | null;
    eid: string | null;
    phoneNumber: string | null;
    carrier: string | null;
    technology: string | null;
  };

  eas: {
    activated: boolean | null;
    activationId: string | null;
    lastSyncTime: string | null;
    reason: string | null;
    status: string | null;
  };

  intelligence: {
    osMatch: 'exact' | 'family' | 'unmapped' | null;
    hardwareMatch: 'exact' | 'alias' | 'unmapped' | null;
    updateStatus: 'current' | 'behind' | 'unsupported' | 'unknown' | null;
  };

  raw: Record<string, string>;
}
```

## Source column classification

### Identity
- Device ID
- Device name
- Azure AD Device ID
- Serial number
- Management name

### Dates and activity
- Enrollment date
- Last check-in
- Management certificate expiration date

### Platform / OS
- OS
- OS version
- Security patch level
- SkuFamily

### Hardware
- Manufacturer
- Model
- ProductName
- ProcessorArchitecture
- SystemManagementBIOSVersion
- TPMManufacturerId
- TPMManufacturerVersion
- Total storage
- Free storage

### User
- UserId
- Primary user UPN
- Primary user email address
- Primary user display name

### Management
- Managed by
- Ownership
- Device state
- Intune registered
- Azure AD registered
- Supervised
- JoinType
- Category

### Security / compliance
- Compliance
- Compliance grace period expiration
- Encrypted
- Jailbroken

### Network
- Wi-Fi MAC
- EthernetMAC
- WiFiIPv4Address
- WiFiSubnetID

### Cellular
- IMEI
- MEID
- ICCID
- EID
- Phone number
- Subscriber carrier
- CellularTechnology

### Exchange ActiveSync
- EAS activated
- EAS activation ID
- Last EAS sync time
- EAS reason
- EAS status

## Normalization rules

### Platform
Do not build dashboard logic directly against the raw `OS` value. Normalize it first. iPhone and iPad must remain distinguishable even if Intune supplies overlapping Apple OS values. Hardware/model intelligence can be used as a secondary discriminator where required.

### Boolean values
Intune exports may represent booleans as localized/display strings. Parsing must explicitly support known source representations. Empty means `null`, not `false`.

### Storage
Convert storage values to bytes in the internal model when the source format can be parsed reliably. Preserve the original source string in `raw`.

### Dates
Parse dates into a consistent internal ISO representation. Never discard the original value.

### Device Intelligence
`versionDisplay`, `manufacturerDisplay`, `modelDisplay`, lifecycle and update status are enrichment fields. They must never overwrite the raw Intune values.

The Analyzer repository is the sole maintained source of its reference data. Windows builds and servicing dates live in `src/generated/windows-builds.json`; platform lifecycle rules live in `src/lifecycleRisk.ts`; model translations live in `src/data/device-models.json`; the synthetic scenarios live in `src/demoData.ts`. Review changes directly against official vendor release, lifecycle, security and hardware documentation. Record the source, verified date and reason for each change; keep standard, Hotpatch, out-of-band and optional updates separate. Do not fetch a separate reference database at build or runtime. Review changes in a tested pull request to preview before publishing the same reviewed snapshot to production. Never use real inventory data in updates or tests.

## Privacy

Intune exports can contain device identifiers, serial numbers, user identities, network identifiers and potentially telephone/cellular identifiers. Therefore:

- reference exports must never be committed;
- ZIP/CSV parsing happens client-side;
- reports are generated client-side;
- Device Intelligence reference data is bundled from the reviewed source snapshot; reference updates are tested and committed to the source before deployment. Both preview and production use the same snapshot, and the browser does not need to fetch reference data;
- the production Content Security Policy prohibits runtime connections (`connect-src 'none'`); no analytics or inventory persistence is implemented.

### Import safety limits

Files and extracted CSV data are limited to 64 MiB. Imports are limited to 100,000 rows, 200 columns, 6,000,000 cells, 65,536 characters per cell and 1,000 ZIP entries. ZIP extraction stops at the actual decompressed-byte limit. Larger exports should be divided into smaller scopes. These limits reduce excessive resource consumption; they are not a guarantee against browser resource exhaustion.

CSV downloads neutralize formula-like text, including full-width variants, without changing original inventory values in memory. Reports escape text before HTML rendering and generate static HTML locally. Downloaded files are not controlled by the Analyzer after saving; handle them according to organizational data protection requirements.
