import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ImportProgress, ImportProgressHandler } from './importer';
import type { ImportResult } from './types';

type Props = {
  mode: 'open' | 'clear';
  replacing: boolean;
  onImport: (file: File, progress: ImportProgressHandler) => Promise<ImportResult>;
  onClose: () => void;
  onClear: () => void;
};
const stepsFor = (isZip: boolean) => [
  { id: 'read', label: 'Read export', description: 'Read the selected file on this device' },
  ...(isZip ? [{ id: 'extract', label: 'Extract archive', description: 'Locate and read the inventory CSV' }] : []),
  { id: 'parse', label: 'Parse CSV', description: 'Read columns and inventory rows' },
  { id: 'process', label: 'Process devices', description: 'Normalize platforms, versions and inventory fields' },
  { id: 'build', label: 'Build dashboard', description: 'Generate insights, filters and reports' }
];

export default function InventoryImportDialog({ mode, replacing, onImport, onClose, onClear }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const browse = useRef<HTMLButtonElement>(null);
  const readyButton = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const locked = useRef(false);
  const [phase, setPhase] = useState<'choose' | 'processing' | 'ready' | 'error'>('choose');
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [issue, setIssue] = useState('');
  const [dragging, setDragging] = useState(false);
  const [seconds, setSeconds] = useState(5);
  const [count, setCount] = useState(0);
  const fileDepth = useRef(0);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    if (mode === 'open') browse.current?.focus();
    return () => {
      node.close();
      requestAnimationFrame(() => {
        if (document.querySelector('dialog[open]')) return;
        if (previous?.isConnected && previous.getClientRects().length) previous.focus({ preventScroll: true });
        else {
          const heading = document.querySelector<HTMLElement>('main h1');
          heading?.setAttribute('tabindex', '-1');
          heading?.focus({ preventScroll: true });
        }
      });
    };
  }, [mode]);

  useEffect(() => {
    if (phase !== 'ready') return;
    readyButton.current?.focus();
    const start = Date.now();
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, 5 - Math.floor((Date.now() - start) / 1000));
      setSeconds(remaining);
      if (!remaining) { window.clearInterval(timer); closeRef.current(); }
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  async function selectFiles(files: FileList | File[]) {
    if (locked.current) return;
    if (files.length !== 1) { setIssue('Choose one Intune inventory CSV or ZIP file.'); return; }
    const file = files[0];
    if (!/\.(csv|zip)$/i.test(file.name)) { setIssue('Choose a CSV or ZIP file exported from Intune.'); return; }
    locked.current = true;
    setDragging(false); fileDepth.current = 0;
    setIssue(''); setProgress(null); setPhase('processing');
    try {
      const result = await onImport(file, setProgress);
      setCount(result.devices.length); setSeconds(5); setPhase('ready');
    } catch (error) {
      setIssue(error instanceof Error ? error.message : 'The export could not be read.');
      setPhase('error'); locked.current = false;
    }
  }
  function drop(event: DragEvent) {
    event.preventDefault(); event.stopPropagation();
    setDragging(false); fileDepth.current = 0;
    if (phase === 'choose' || phase === 'error') void selectFiles(event.dataTransfer.files);
  }
  const choose = phase === 'choose' || phase === 'error';
  const ready = phase === 'ready';
  const heading = mode === 'clear' ? 'Clear inventory?' : ready ? 'Inventory ready' : phase === 'processing' ? 'Analyzing your inventory' : phase === 'error' ? 'Could not process this export' : replacing ? 'Open new export' : 'Open Intune export';
  return createPortal(<dialog ref={dialog} className="importProgressBackdrop" aria-labelledby="inventory-dialog-title" onCancel={event => {event.preventDefault(); if(phase !== 'processing') onClose();}} onDragOver={event=>event.preventDefault()} onDrop={event=>event.preventDefault()}>
    <section className={`importProgressPanel ${ready ? 'importReady' : phase === 'error' ? 'importFailed' : ''}`}>
      <header className="importProgressHead"><span className="importProgressFileIcon"><FileIcon/></span><div><h2 id="inventory-dialog-title">{heading}</h2><p className="importProgressFileName">{mode === 'clear' ? 'End this local inventory session' : choose ? 'Native Microsoft Intune CSV or ZIP export' : progress?.fileName}</p></div>{phase !== 'processing' && <button type="button" className="inventoryDialogClose" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}</header>
      {mode === 'clear' ? <><p className="inventoryClearCopy">Remove the loaded inventory and its filters from this browser tab. Your original export and previously downloaded reports stay on your device.</p><div className="inventoryDialogActions"><button type="button" className="inventoryDialogSecondary" autoFocus onClick={onClose}>Cancel</button><button type="button" className="inventoryDialogPrimary danger" onClick={onClear}>Clear inventory</button></div></> : <>
        {choose ? <>
          {replacing && <p className="inventoryReplaceNote">The current inventory stays available until the new export has been processed successfully.</p>}
          {issue && <div role="alert" className="importProgressError"><strong>{phase === 'error' ? 'Import failed' : 'Choose a supported file'}</strong><p>{issue}</p></div>}
          <div className={`inventoryDropZone${dragging ? ' dragging' : ''}`} onDragEnter={event=>{event.preventDefault();if(event.dataTransfer.types.includes('Files')){fileDepth.current++;setDragging(true)}}} onDragLeave={event=>{event.preventDefault();if(--fileDepth.current<=0){fileDepth.current=0;setDragging(false)}}} onDragOver={event=>{event.preventDefault();event.dataTransfer.dropEffect='copy'}} onDrop={drop}>
            <span className="inventoryDropIcon"><FileIcon/></span><strong>Drag and drop your export here</strong><span>CSV or ZIP · One file · Up to 64 MiB</span><button ref={browse} type="button" className="inventoryDialogPrimary" onClick={()=>input.current?.click()}>Browse files</button>
            <input ref={input} hidden type="file" accept=".csv,.zip" onChange={event=>{const files=Array.from(event.currentTarget.files??[]);event.currentTarget.value='';if(files.length)void selectFiles(files)}}/>
          </div>
          <div className="inventoryPrivacyCard"><span className="inventoryPrivacyIcon"><LockIcon/></span><div><strong>Private by design</strong><p>Your export is opened and analyzed locally in this browser. No device or user data is sent to a server or saved to browser storage. Clearing the inventory or reloading this tab removes it from the Analyzer.</p></div></div>
        </> : <div className="importProgressBody"><div className="importProgressCurrent" role="status" aria-live="polite"><div><strong>{ready?'Ready to go':progress?.label??'Reading export'}</strong><span>{ready?`${count.toLocaleString()} devices processed successfully`:progress?.detail??'Preparing to read the selected file'}</span></div><b>{ready?100:Math.round(progress?.progress??0)}%</b></div><div className="importProgressTrack" role="progressbar" aria-label="Inventory processing" aria-valuenow={ready?100:Math.round(progress?.progress??0)}><i style={{width:`${ready?100:Math.max(2,Math.min(100,progress?.progress??0))}%`}}/></div><div className="importProgressSteps">{stepsFor(progress?.isZip??false).map((step,index,steps)=>{const done=ready||index<steps.findIndex(s=>s.id===progress?.stage);const active=!ready&&step.id===progress?.stage;return <div key={step.id} className={`importProgressStep${done?' complete':''}${active?' active':''}`}><span className="importStepState" aria-hidden="true">{done?<svg viewBox="0 0 16 16"><path d="m3.3 8.3 2.9 2.9 6.5-6.5"/></svg>:<i/>}</span><div><strong>{ready&&step.id==='build'?'Dashboard ready':step.label}</strong><small>{ready&&step.id==='build'?'Insights, filters and reports are ready':step.description}</small></div></div>})}</div>{ready&&<div className="importProgressReadyAction"><button ref={readyButton} type="button" onClick={onClose}>Open dashboard <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9m-3-4 4 4-4 4"/></svg></button><small>Opening dashboard in {seconds} second{seconds===1?'':'s'}…</small></div>}<footer className="importProgressPrivacy"><LockIcon/><span>Processing stays local in this browser. Inventory data is not uploaded.</span></footer></div>}
      </>}
    </section>
  </dialog>,document.body);
}
function FileIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M14 3.5V8h4M8 12h8M8 16h6"/></svg>}
function LockIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>}
