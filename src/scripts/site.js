// Progressive enhancements for a fully static page. No telemetry or remote requests.
const views = {
  code: {src:'/media/code-arm64.webp', label:'AARCH64 / MACH-O', caption:'ARM64 disassembly · native macOS capture', alt:'Hiewbie disassembling its own ARM64 macOS executable, with addresses, machine-code bytes, instructions, and function keys'},
  hex: {src:'/media/hex.webp', label:'HEX / MACH-O HEADER', caption:'Hex view · Mach-O header bytes', alt:'Hiewbie Hex view showing the Mach-O magic bytes, header, and matching text representation'},
  structures: {src:'/media/structures.webp', label:'MACH-O / LOAD COMMANDS', caption:'Executable structures · Mach-O load commands', alt:'Hiewbie executable structures view with parsed Mach-O load-command records and their backing file offsets'},
};

/** Use the conventional single-tab-stop pattern for both tab lists. */
function wireTabs(selector, onSelect) {
  const tabs = [...document.querySelectorAll(selector)];
  const select = (tab, focus = false) => {
    tabs.forEach(item => {
      const active = item === tab;
      item.setAttribute('aria-selected', String(active));
      item.tabIndex = active ? 0 : -1;
    });
    onSelect(tab);
    if (focus) tab.focus();
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) {
        event.preventDefault();
        select(tabs[next], true);
      }
    });
  });
}

wireTabs('.hero-view-tabs [role="tab"]', tab => {
  const view = views[tab.dataset.view];
  if (!view) return;
  const screen = document.querySelector('#hero-screen');
  screen.src = view.src;
  screen.alt = view.alt;
  const enlarge = document.querySelector('.hero-image-button');
  enlarge.dataset.full = view.src;
  enlarge.dataset.caption = view.caption;
  enlarge.setAttribute('aria-label', `Enlarge: ${view.alt}`);
  document.querySelector('#hero-view-label').textContent = view.label;
  document.querySelector('#hero-preview').setAttribute('aria-labelledby', tab.id);
});

const byteFields = [
  {from:0,to:3,name:'ELF magic',description:'7F 45 4C 46. Four bytes that say: this is an ELF executable.'},
  {from:4,to:4,name:'64-bit class',description:'02 selects ELFCLASS64: a 64-bit executable layout.'},
  {from:5,to:5,name:'Little-endian encoding',description:'01 means multi-byte numbers store their least significant byte first.'},
  {from:6,to:6,name:'ELF identification version',description:'01 identifies the current ELF identification format.'},
  {from:7,to:7,name:'System V ABI',description:'00 selects the generic System V application binary interface.'},
  {from:8,to:8,name:'ABI version',description:'00 is the ABI version value in this example header.'},
  {from:9,to:15,name:'Reserved padding',description:'These identification bytes are reserved and set to zero.'},
  {from:16,to:17,name:'Executable file',description:'02 00 is ET_EXEC in little-endian order: an executable file.'},
  {from:18,to:19,name:'x86-64 architecture',description:'3E 00 is machine type 62: AMD x86-64.'},
  {from:20,to:23,name:'ELF version',description:'01 00 00 00 is EV_CURRENT, the current object-file version.'},
  {from:24,to:31,name:'Entry point: 0x401000',description:'00 10 40 00 00 00 00 00. Read little-endian, these bytes give the entry address 0x401000.'},
];
const byteButtons = [...document.querySelectorAll('.hex-byte')];
byteButtons.forEach((button,index) => {
  button.addEventListener('click', () => {
    const offset = Number(button.dataset.byte);
    const field = byteFields.find(item=>offset>=item.from&&offset<=item.to);
    if (!field) return;
    byteButtons.forEach(item => {
      const position = Number(item.dataset.byte);
      item.classList.toggle('selected', item === button);
      item.classList.toggle('field-related', item !== button && position>=field.from && position<=field.to);
      item.setAttribute('aria-pressed',String(item===button));
    });
    document.querySelector('#byte-offset').textContent = `0x${offset.toString(16).padStart(2,'0').toUpperCase()}`;
    document.querySelector('#byte-value').textContent = button.textContent;
    document.querySelector('#byte-name').textContent = field.name;
    document.querySelector('#byte-description').textContent = field.description;
  });
  button.addEventListener('keydown',event=>{
    const steps = {ArrowRight:1,ArrowLeft:-1,ArrowDown:8,ArrowUp:-8};
    const step = steps[event.key];
    if (step === undefined) return;
    const next = index+step;
    if(next<0||next>=byteButtons.length) return;
    event.preventDefault();
    byteButtons[next].focus();
    byteButtons[next].click();
  });
});

const buildPrefix = 'git clone https://github.com/stokaro/hiewbie.git\ncd hiewbie\ncargo build --release --locked --package hiewbie\n';
const platformDetails = {
  macos: {run:'./target/release/hiewbie --mode hex path/to/file.bin',label:'TERMINAL',requirements:'Requires Rust and Xcode command line tools. The repository pins the Rust toolchain.'},
  linux: {run:'./target/release/hiewbie --mode hex path/to/file.bin',label:'TERMINAL',requirements:'Requires Rust and a native system linker. The repository pins the Rust toolchain.'},
  windows: {run:'.\\target\\release\\hiewbie.exe --mode hex path\\to\\file.bin',label:'POWERSHELL',requirements:'Requires Rust and the MSVC build tools. Use a developer terminal. The repository pins the Rust toolchain.'},
  freebsd: {run:'./target/release/hiewbie --mode hex path/to/file.bin',label:'TERMINAL',requirements:'Requires Rust and a native system linker. FreeBSD builds have dedicated qualification workflows; full release qualification remains in progress.'},
};
wireTabs('.install-tabs [role="tab"]', tab=>{
  const platform=platformDetails[tab.dataset.platform];
  if(!platform)return;
  document.querySelector('#build-command').textContent=buildPrefix+platform.run;
  document.querySelector('#shell-label').textContent=platform.label;
  document.querySelector('#build-requirements').textContent=platform.requirements;
  document.querySelector('#install-panel').setAttribute('aria-labelledby',tab.id);
  document.querySelector('#copy-label').textContent='Copy commands';
});

let resetCopy;
document.querySelector('#copy-command')?.addEventListener('click',async()=>{
  const code=document.querySelector('#build-command');
  const status=document.querySelector('#copy-status');
  try{
    await navigator.clipboard.writeText(code.textContent);
    document.querySelector('#copy-label').textContent='Copied';
    status.textContent='Build and run commands copied to clipboard.';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(code);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.querySelector('#copy-label').textContent='Text selected';
    status.textContent='Clipboard unavailable. Commands are selected. Press Control+C or Command+C to copy.';
  }
  window.clearTimeout(resetCopy);
  resetCopy=window.setTimeout(()=>{document.querySelector('#copy-label').textContent='Copy commands';},3000);
});

const screenshotDialog=document.querySelector('#screenshot-dialog');
let previousFocus;
document.querySelectorAll('.screenshot-open').forEach(button=>{
  button.addEventListener('click',()=>{
    if(!screenshotDialog)return;
    previousFocus=button;
    const image=document.querySelector('#dialog-image');
    image.src=button.dataset.full;
    image.alt=button.querySelector('img')?.alt||button.dataset.caption;
    document.querySelector('#dialog-caption').textContent=button.dataset.caption;
    screenshotDialog.showModal();
    document.querySelector('#close-screenshot').focus();
  });
});
document.querySelector('#close-screenshot')?.addEventListener('click',()=>screenshotDialog.close());
screenshotDialog?.addEventListener('click',event=>{
  if(event.target!==screenshotDialog)return;
  const bounds=screenshotDialog.getBoundingClientRect();
  if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)screenshotDialog.close();
});
screenshotDialog?.addEventListener('close',()=>previousFocus?.focus());

// The recording never autoplays. Pause when it leaves the viewport, retaining
// the user's position; no animation runs unseen or against reduced-motion prefs.
const video=document.querySelector('#demo-video');
if(video&&'IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    if(!entries[0].isIntersecting&&!video.paused)video.pause();
  },{threshold:.05});
  observer.observe(video);
}
