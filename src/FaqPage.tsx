import { isValidElement, useMemo, useState, type ReactNode } from 'react';

type FaqEntry = { q: string; answer: ReactNode };
type FaqGroup = { id: string; title: string; entries: FaqEntry[] };
const projectUrl = 'https://github.com/roryvossepoel/Intune-Device-Inventory-Analyzer';

const groups: FaqGroup[] = [
  { id: 'getting-started', title: 'Getting started', entries: [
    { q: 'What does the Analyzer do?', answer: <>It turns a native Microsoft Intune device inventory export into an interactive dashboard, searchable Device Explorer and management reports. No Microsoft Graph integration, tenant sign-in or separate application backend is required.</> },
    { q: 'How do I obtain an inventory export?', answer: <>Open the Microsoft Intune admin center, go to the list of managed devices and use its export action. Include the available inventory columns and keep the downloaded CSV or ZIP unchanged. Then choose Open Intune export in the Analyzer and browse for or drop the file into the local import dialog. No tenant connection is needed by the Analyzer itself.</> },
    { q: 'Which files can I open?', answer: <>Use a device inventory export from the Microsoft Intune admin center. Open the CSV directly or the ZIP containing a single CSV. If an archive contains multiple CSV files, extract the device inventory CSV first and open that file instead. Keep the original export columns for the most complete insights. For browser safety, the file and extracted CSV are limited to 64 MiB, with up to 100,000 rows, 200 columns and 6 million cells. Export a smaller scope if a limit is reached.</> },
    { q: 'Can I try the Analyzer without my own inventory?', answer: <>Yes. Choose Explore demo inventory on the homepage to try the dashboard, Device Explorer and reports with synthetic example data. The demo does not represent a real organization.</> },
  ] },
  { id: 'privacy', title: 'Privacy & data', entries: [
    { q: 'Is my Intune inventory uploaded or stored?', answer: <>No. Device and user data from your export is read and analyzed locally in your browser. The Analyzer does not send the inventory to a server or persist it in browser storage.</> },
    { q: 'What happens when I reload or close the page?', answer: <>The loaded inventory is held in memory. Returning to the homepage retains the inventory while the tab remains open. For an imported export, Clear inventory ends the local session. Reloading or closing the page removes any loaded inventory from the Analyzer. Your original export and any files you downloaded remain on your device.</> },
    { q: 'Are downloaded reports and CSV files private too?', answer: <>Files are generated locally, but they can contain information from your inventory. Store and share them according to your organization's data protection requirements. The Analyzer cannot control what happens to files once downloaded.</> },
  ] },
  { id: 'dashboard', title: 'Understanding the dashboard', entries: [
    { q: 'How are the four dashboard KPIs calculated?', answer: <>
      <dl className="faqDefinitions">
        <div><dt>Managed devices</dt><dd>All device records in the selected scope, including a count of those checked in within 30 days.</dd></div>
        <div><dt>Compliance</dt><dd>The percentage of scoped records reported as compliant, with a separate percentage for active devices.</dd></div>
        <div><dt>Reported encryption</dt><dd>The percentage reported as encrypted, with separate counts for not encrypted and unknown.</dd></div>
        <div><dt>Inactive devices (&gt;30 days)</dt><dd>Devices whose last reported check-in is older than 30 days. The supporting counts distinguish devices over 90 days and unknown check-in dates.</dd></div>
      </dl>
    </> },
    { q: 'Why do cards, counts and filters change with my selection?', answer: <>Platform and activity selections narrow the inventory used by the dashboard and Explorer. Platform-specific cards and filters appear when relevant to the selected scope. Related findings can overlap, so their counts should not be added together as if they were distinct devices.</> },
    { q: 'What do the status colors and unknown values mean?', answer: <>Blue identifies informational metrics, green a favorable reported state, amber a signal that may require attention, and red an adverse or critical state. Gray represents unknown or unavailable information. An unknown value is not proof that a device is compliant, encrypted, healthy or at risk. The four headline KPI colors follow these Analyzer rules, not Microsoft standards:
      <dl className="faqDefinitions">
        <div><dt>Managed devices</dt><dd>Always blue (informational).</dd></div>
        <div><dt>Compliance</dt><dd>Green at 90% or higher, amber at 75% to below 90%, red below 75%. Calculated over all records in the selected scope; gray when the scope is empty.</dd></div>
        <div><dt>Reported encryption</dt><dd>Amber when at least one device is reported not encrypted. Otherwise gray if encryption status is unknown for any device or the scope is empty, green when all devices are reported encrypted.</dd></div>
        <div><dt>Inactive devices</dt><dd>Amber when at least one device last checked in over 30 days ago. Otherwise gray if any check-in date is unknown or the scope is empty, green when all devices are active.</dd></div>
      </dl>
    </> },
    { q: 'What does device activity mean?', answer: <>Active devices reported a check-in within the last 30 days. Inactive devices last checked in more than 30 days ago; devices over 90 days form a subset. Missing, invalid or future check-in timestamps are treated as unknown, not inactive.</> },
    { q: 'How should I interpret lifecycle and security findings?', answer: <>The Analyzer uses available inventory fields and built-in lifecycle reference data. Windows lifecycle assessment depends on the detected release and applicable edition; an unrecognized release or edition cannot establish support status. Android patch levels older than 90 days are an attention signal, not proof of a specific vulnerability. Findings describe a snapshot to investigate, not an automatic remediation recommendation.</> },
    { q: 'Does the dashboard show live Intune information?', answer: <>No. Insights reflect the contents of the imported export and the Analyzer's assessment rules and reference data. To review a newer inventory, generate and open a fresh export. Confirm important findings in Intune before taking action.</> },
  ] },
  { id: 'explorer-reports', title: 'Device Explorer & reports', entries: [
    { q: 'Can I see which devices contribute to a finding?', answer: <>Select a device-count KPI, supported chart row or attention finding to open the corresponding records in Device Explorer. Combine search and filters, inspect the original export fields on a device and download the filtered results as CSV. Exported text that resembles a spreadsheet formula is escaped to reduce the risk of accidental formula execution; original inventory fields remain unchanged in the Analyzer.</> },
    { q: 'What do possible duplicate devices mean?', answer: <>Records with a shared serial number can indicate multiple registrations of the same physical device. Treat them as candidates for investigation rather than proof of a duplicate or a recommendation to delete a record.</> },
    { q: 'Can I create a report of my inventory?', answer: <>Open Reports to choose management assessment topics and review the resulting document. Download it as HTML or use Print / Save as PDF in your browser. Reports reflect the inventory and available information, not a live tenant assessment.</> },
  ] },
  { id: 'project-support', title: 'Project & support', entries: [
    { q: 'Is this an open-source project?', answer: <>Yes. You can inspect the <a href={projectUrl} target="_blank" rel="noreferrer">source code on GitHub</a>, review how the local analysis works, fork the project or host it yourself.</> },
    { q: 'Where can I report a problem or suggest an improvement?', answer: <>Use <a href={projectUrl+'/issues'} target="_blank" rel="noreferrer">GitHub Issues</a> for reproducible issues, suggestions or missing device intelligence mappings. Describe the affected view and expected result, but do not attach real device inventory or personal data.</> },
  ] },
];

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

export default function FaqPage({ children }: { children?: ReactNode }) {
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();
  const filtered = useMemo(() => groups.map(group => ({
    ...group,
    entries: normalized ? group.entries.filter(entry =>
      `${group.title} ${entry.q} ${textOf(entry.answer)}`.toLowerCase().includes(normalized)
    ) : group.entries,
  })).filter(group => group.entries.length > 0), [normalized]);
  const count = filtered.reduce((sum, group) => sum + group.entries.length, 0);

  return <main className="faqPage workspace">
    {children}
    <header className="faqPageHead">
      <div>
        <h1>Frequently asked questions</h1>
        <p>Find out how the Analyzer works, how your data is handled and what the inventory insights mean.</p>
      </div>
      <div className="faqSearch">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
        <input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search FAQ…" aria-label="Search frequently asked questions"/>
        {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear FAQ search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>}
      </div>
    </header>

    <div className="faqReadingLayout">
      <aside className="faqTopics">
        <nav aria-label="FAQ topics">
          <h2>Topics</h2>
          {filtered.map(group => <a key={group.id} href={'#faq-'+group.id} onClick={event => {
            event.preventDefault();
            document.getElementById('faq-'+group.id)?.scrollIntoView({ block: 'start' });
          }}>{group.title}</a>)}
        </nav>
      </aside>

      <div className="faqReadingContent">
        {normalized && <p className="faqSearchStatus" role="status">{count} {count === 1 ? 'answer' : 'answers'} found</p>}
        {filtered.length ? filtered.map(group => <section key={group.id} id={'faq-'+group.id} className="faqSection" aria-labelledby={'faq-heading-'+group.id}>
          <h2 id={'faq-heading-'+group.id}>{group.title}</h2>
          {group.entries.map(entry => <article className="faqEntry" key={entry.q}>
            <h3>{entry.q}</h3>
            <div className="faqEntryAnswer">{entry.answer}</div>
          </article>)}
        </section>) : <section className="faqEmpty">
          <h2>No matching questions</h2>
          <p>Try a different search term.</p>
          <button type="button" onClick={() => setQuery('')}>Clear search</button>
        </section>}
      </div>
    </div>
  </main>;
}
