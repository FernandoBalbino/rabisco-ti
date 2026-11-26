// Um "rabisco" de cada peça: o jeito simples de desenhar, só com formas que a mesa tem (linha, retângulo, círculo).
// Desenhos originais deste projeto, em SVG (traço 3,5 px, cantos redondos; `f` = preenchimento claro).
const R: Record<string, string> = {
  mouse: `<path d="M80 26c-20 0-30 16-30 40s12 40 30 40 30-16 30-40-10-40-30-40z"/><path d="M50 60h60M80 26v34"/><rect class="f" x="75" y="36" width="10" height="16" rx="5"/><path d="M80 26c0-9 5-14 16-16s20-2 26-8"/>`,
  teclado: `<rect x="12" y="34" width="136" height="58" rx="8"/><path d="M26 50h6M40 50h6M54 50h6M68 50h6M82 50h6M96 50h6M110 50h6M124 50h8M28 63h6M42 63h6M56 63h6M70 63h6M84 63h6M98 63h6M112 63h6M126 63h6M50 78h60M30 78h8M122 78h8"/>`,
  monitor: `<rect x="20" y="14" width="120" height="76" rx="6"/><rect class="f" x="29" y="23" width="102" height="58" rx="2"/><path d="M80 90v14M56 106h48"/>`,
  impressora: `<path d="M46 46V18h68v28"/><rect x="20" y="46" width="120" height="44" rx="8"/><rect class="f" x="46" y="74" width="68" height="34" rx="2"/><path d="M56 86h48M56 97h30"/><circle cx="124" cy="60" r="3"/>`,
  webcam: `<circle cx="80" cy="48" r="32"/><circle class="f" cx="80" cy="48" r="14"/><circle cx="80" cy="48" r="4"/><path d="M68 80l-6 14h36l-6-14M48 98h64"/><circle cx="104" cy="28" r="2.5"/>`,
  fone: `<path d="M36 80V62a44 44 0 0 1 88 0v18"/><rect class="f" x="24" y="72" width="24" height="38" rx="9"/><rect class="f" x="112" y="72" width="24" height="38" rx="9"/><path d="M36 104c4 8 14 10 24 8"/>`,
  microfone: `<rect class="f" x="62" y="10" width="36" height="56" rx="18"/><path d="M62 30h14M62 42h14M84 30h14M84 42h14"/><path d="M52 48a28 28 0 0 0 56 0"/><path d="M80 76v18M80 94l-24 18M80 94l24 18M80 94v18"/>`,
  'caixa-som': `<rect x="26" y="14" width="48" height="94" rx="6"/><circle cx="50" cy="38" r="9"/><circle class="f" cx="50" cy="76" r="17"/><rect x="86" y="14" width="48" height="94" rx="6"/><circle cx="110" cy="38" r="9"/><circle class="f" cx="110" cy="76" r="17"/>`,
  controle: `<path d="M44 38h72c14 0 22 12 24 30s-2 36-14 36c-10 0-14-14-22-20H56c-8 6-12 20-22 20-12 0-16-18-14-36s10-30 24-30z"/><path d="M48 56v18M39 65h18"/><circle cx="110" cy="56" r="4"/><circle cx="121" cy="66" r="4"/><circle cx="99" cy="66" r="4"/><circle cx="110" cy="76" r="4"/>`,
  pendrive: `<rect class="f" x="24" y="42" width="84" height="38" rx="9"/><rect x="108" y="49" width="32" height="24" rx="2"/><path d="M118 57h5M127 57h5"/><circle cx="40" cy="61" r="6"/>`,
  nobreak: `<rect x="48" y="10" width="68" height="102" rx="8"/><rect class="f" x="60" y="24" width="44" height="22" rx="3"/><circle cx="82" cy="78" r="11"/><path d="M82 70v8"/><path d="M34 34l-9 16h11l-9 16"/>`,
  roteador: `<rect x="18" y="66" width="124" height="32" rx="8"/><path d="M42 66 32 16M80 66V12M118 66l10-50"/><circle cx="40" cy="82" r="3"/><circle cx="54" cy="82" r="3"/><circle cx="68" cy="82" r="3"/><circle cx="82" cy="82" r="3"/><path d="M98 40a14 14 0 0 1 20 0M92 32a22 22 0 0 1 32 0"/>`,
  switch: `<rect x="10" y="38" width="140" height="44" rx="6"/><rect class="f" x="22" y="52" width="12" height="12" rx="2"/><rect class="f" x="40" y="52" width="12" height="12" rx="2"/><rect class="f" x="58" y="52" width="12" height="12" rx="2"/><rect class="f" x="76" y="52" width="12" height="12" rx="2"/><rect class="f" x="94" y="52" width="12" height="12" rx="2"/><rect class="f" x="112" y="52" width="12" height="12" rx="2"/><circle cx="136" cy="58" r="3"/><path d="M28 64v24c0 10 8 14 18 14M64 64v28"/>`,
  'cabo-rede': `<path d="M10 96c26 0 32-34 54-34h34"/><rect class="f" x="98" y="48" width="50" height="28" rx="4"/><path d="M110 56v12M119 56v12M128 56v12M137 56v12"/><path d="M110 48l6-12h20l2 12"/>`,
  'placa-rede': `<rect class="f" x="16" y="28" width="112" height="58" rx="4"/><path d="M30 86h64v9H30z"/><rect x="128" y="20" width="12" height="84" rx="2"/><rect x="112" y="44" width="24" height="20" rx="2"/><rect x="40" y="42" width="28" height="28" rx="3"/><path d="M78 48h20M78 58h20"/>`,
  ram: `<rect x="10" y="36" width="140" height="46" rx="4"/><rect class="f" x="22" y="46" width="18" height="20" rx="2"/><rect class="f" x="48" y="46" width="18" height="20" rx="2"/><rect class="f" x="74" y="46" width="18" height="20" rx="2"/><rect class="f" x="100" y="46" width="18" height="20" rx="2"/><rect class="f" x="126" y="46" width="14" height="20" rx="2"/><path d="M10 82v8h64v-8M86 82v8h64v-8"/>`,
  processador: `<rect x="34" y="14" width="92" height="92" rx="6"/><rect class="f" x="50" y="30" width="60" height="60" rx="4"/><path d="M34 32h-10M34 48h-10M34 64h-10M34 80h-10M34 96h-10M126 32h10M126 48h10M126 64h10M126 80h10M126 96h10M52 14V4M68 14V4M84 14V4M100 14V4M52 106v10M68 106v10M84 106v10M100 106v10"/><path d="M40 98l6 0-6-6z"/>`,
  'placa-mae': `<rect x="18" y="8" width="124" height="104" rx="4"/><rect class="f" x="32" y="20" width="36" height="36" rx="2"/><path d="M86 18v42M96 18v42M106 18v42"/><path d="M28 74h74M28 90h74"/><rect x="114" y="72" width="18" height="18" rx="2"/><circle cx="124" cy="30" r="7"/>`,
  fonte: `<rect x="18" y="22" width="124" height="80" rx="6"/><circle class="f" cx="64" cy="62" r="30"/><path d="M64 32v60M34 62h60M43 41l42 42M85 41 43 83"/><rect x="108" y="38" width="24" height="18" rx="2"/><path d="M116 102c0 8 8 12 22 12"/>`,
  cooler: `<rect x="24" y="72" width="112" height="36" rx="2"/><path d="M36 72v36M48 72v36M60 72v36M72 72v36M84 72v36M96 72v36M108 72v36M120 72v36"/><circle class="f" cx="80" cy="38" r="30"/><circle cx="80" cy="38" r="7"/><path d="M80 31c-4-10 2-18 10-18M87 38c10-4 18 2 18 10M80 45c4 10-2 18-10 18M73 38c-10 4-18-2-18-10"/>`,
  hd: `<rect x="28" y="8" width="104" height="104" rx="8"/><circle class="f" cx="78" cy="54" r="34"/><circle cx="78" cy="54" r="6"/><path d="M118 98 90 64"/><circle cx="118" cy="98" r="5"/><circle cx="38" cy="18" r="2"/><circle cx="122" cy="18" r="2"/>`,
  ssd: `<rect class="f" x="24" y="18" width="112" height="84" rx="6"/><path d="M24 76h112"/><path d="M40 34h40M40 46h24"/><path d="M104 102v6M114 102v6M124 102v6"/>`,
  'placa-video': `<rect x="12" y="24" width="120" height="60" rx="6"/><circle class="f" cx="46" cy="54" r="21"/><circle class="f" cx="98" cy="54" r="21"/><circle cx="46" cy="54" r="4"/><circle cx="98" cy="54" r="4"/><path d="M28 84v10h66V84"/><rect x="132" y="18" width="12" height="78" rx="2"/>`,
  gabinete: `<rect x="42" y="6" width="76" height="106" rx="6"/><circle cx="80" cy="24" r="6"/><path d="M56 42h48M56 52h48"/><path d="M56 78h48M56 87h48M56 96h48"/><path d="M50 112v6M110 112v6"/>`,
};

export function Rabisco({ peca, titulo }: { peca: string; titulo: string }) {
  return (
    <svg
      viewBox="0 0 160 120" role="img" aria-label={titulo} fill="none" stroke="#131416" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: `<title>${titulo}</title><style>.f{fill:#dcebef}</style>${R[peca] ?? ''}` }}
    />
  );
}
