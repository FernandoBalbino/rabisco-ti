// As 24 peças do jogo (20 rodadas: sobra escolha até o fim). `aceitas` são as respostas certas;
// a comparação ignora acentos, maiúsculas, hífens, espaços e palavras como "de", "o", "um".
// `fotos` ficam em web/public/pecas/ (imagens do LeilãoTEC e do Impostor da Rede).

export interface Peca {
  id: string;
  nome: string;
  categoria: string;
  sobre: string;
  aceitas: string[];
  fotos: { arquivo: string; legenda: string }[];
}

const f = (arquivo: string, legenda: string) => ({ arquivo, legenda });

export const PECAS: Peca[] = [
  {
    id: 'mouse', nome: 'Mouse', categoria: 'Periférico de entrada',
    sobre: 'Move o ponteiro na tela e envia os cliques para o computador.',
    aceitas: ['mouse', 'rato', 'mouse sem fio', 'mouse gamer'],
    fotos: [f('mouse-simples', 'Com fio'), f('mouse-sem-fio', 'Sem fio'), f('mouse-gamer', 'Gamer')],
  },
  {
    id: 'teclado', nome: 'Teclado', categoria: 'Periférico de entrada',
    sobre: 'Envia letras, números e atalhos para o computador.',
    aceitas: ['teclado', 'keyboard', 'teclado gamer', 'teclado sem fio'],
    fotos: [f('kb-simples', 'Com fio'), f('kb-sem-fio', 'Sem fio'), f('kb-gamer', 'Gamer')],
  },
  {
    id: 'monitor', nome: 'Monitor', categoria: 'Periférico de saída',
    sobre: 'Mostra a imagem que a placa de vídeo gera.',
    aceitas: ['monitor', 'tela', 'display', 'monitor gamer'],
    fotos: [f('mon-19', 'Comum'), f('mon-24', 'Tela larga'), f('mon-27g', 'Curvo')],
  },
  {
    id: 'impressora', nome: 'Impressora', categoria: 'Periférico de saída',
    sobre: 'Passa para o papel os documentos e as imagens do computador.',
    aceitas: ['impressora', 'printer', 'impressora multifuncional', 'multifuncional'],
    fotos: [f('impressora', 'Jato de tinta')],
  },
  {
    id: 'webcam', nome: 'Webcam', categoria: 'Periférico de entrada',
    sobre: 'Captura vídeo para chamadas e aulas online.',
    aceitas: ['webcam', 'camera', 'camera web', 'camera de computador', 'cam'],
    fotos: [f('webcam', 'Presa no monitor')],
  },
  {
    id: 'fone', nome: 'Fone de ouvido', categoria: 'Periférico de saída',
    sobre: 'Toca o som só para quem usa. Com microfone vira headset, que é de entrada e saída.',
    aceitas: ['fone de ouvido', 'fone', 'fones', 'fones de ouvido', 'headset', 'headphone', 'fone com microfone', 'fone gamer'],
    fotos: [f('headset', 'Headset com microfone')],
  },
  {
    id: 'microfone', nome: 'Microfone', categoria: 'Periférico de entrada',
    sobre: 'Capta a voz e transforma o som em sinal para o computador.',
    aceitas: ['microfone', 'mic', 'microfone de mesa', 'microfone condensador'],
    fotos: [f('microfone', 'De mesa, com tripé')],
  },
  {
    id: 'caixa-som', nome: 'Caixa de som', categoria: 'Periférico de saída',
    sobre: 'Toca o áudio do computador para o ambiente todo.',
    aceitas: ['caixa de som', 'caixinha de som', 'caixas de som', 'alto falante', 'alto falantes', 'speaker', 'caixa acustica'],
    fotos: [f('caixa-som', 'Par de caixas')],
  },
  {
    id: 'controle', nome: 'Controle', categoria: 'Periférico de entrada',
    sobre: 'Envia comandos de botões e direcionais para os jogos.',
    aceitas: ['controle', 'joystick', 'gamepad', 'controle de videogame', 'manete', 'controle de jogo'],
    fotos: [f('controle', 'Gamepad')],
  },
  {
    id: 'pendrive', nome: 'Pen drive', categoria: 'Armazenamento',
    sobre: 'Guarda arquivos em memória flash e liga na porta USB.',
    aceitas: ['pen drive', 'flash drive', 'memoria usb', 'pen drive usb'],
    fotos: [f('pendrive', 'De metal'), f('so-linux', 'Com tampa'), f('so-windows', 'Colorido')],
  },
  {
    id: 'nobreak', nome: 'Nobreak', categoria: 'Energia',
    sobre: 'Tem bateria e mantém o computador ligado quando a energia cai.',
    aceitas: ['nobreak', 'no break', 'ups'],
    fotos: [f('nobreak', 'Nobreak de mesa')],
  },
  {
    id: 'roteador', nome: 'Roteador', categoria: 'Rede',
    sobre: 'Liga os aparelhos à internet, por cabo ou Wi-Fi, e distribui os endereços da rede.',
    aceitas: ['roteador', 'router', 'roteador wifi', 'roteador sem fio'],
    fotos: [f('roteador', 'Com antenas Wi-Fi')],
  },
  {
    id: 'switch', nome: 'Switch', categoria: 'Rede',
    sobre: 'Tem várias portas de rede e liga os computadores da mesma rede local por cabo.',
    aceitas: ['switch', 'switch de rede', 'comutador'],
    fotos: [f('switch', 'Switch de 24 portas')],
  },
  {
    id: 'cabo-rede', nome: 'Cabo de rede', categoria: 'Rede',
    sobre: 'Cabo de par trançado com conector RJ-45 nas pontas; liga o PC ao roteador ou ao switch.',
    aceitas: ['cabo de rede', 'cabo rj45', 'rj45', 'cabo ethernet', 'cabo utp', 'ethernet', 'cabo de internet', 'cabo lan', 'conector rj45'],
    fotos: [f('cabo-rede', 'Cabo enrolado'), f('rj45', 'Conector RJ-45'), f('tomada-rede', 'Tomada de rede')],
  },
  {
    id: 'placa-rede', nome: 'Placa de rede', categoria: 'Componente interno',
    sobre: 'Placa encaixada na placa-mãe que dá ao PC uma porta para o cabo de rede.',
    aceitas: ['placa de rede', 'nic', 'placa ethernet', 'placa de rede pci', 'adaptador de rede'],
    fotos: [f('placa-rede', 'Placa PCI Express')],
  },
  {
    id: 'ram', nome: 'Memória RAM', categoria: 'Componente interno',
    sobre: 'Guarda os dados dos programas abertos. Quando o PC desliga, ela se apaga.',
    aceitas: ['memoria ram', 'ram', 'pente de memoria', 'pente de ram', 'memoria ram ddr', 'ddr', 'ddr4', 'ddr5', 'modulo de memoria'],
    fotos: [f('ram-2', 'Sem dissipador'), f('ram-8', 'Com dissipador'), f('ram-16g', 'Com luz RGB')],
  },
  {
    id: 'processador', nome: 'Processador', categoria: 'Componente interno',
    sobre: 'É o cérebro do computador: executa as instruções dos programas.',
    aceitas: ['processador', 'cpu', 'chip processador', 'microprocessador'],
    fotos: [f('cpu-i3', 'Visto de cima'), f('cpu-r5', 'Outro modelo'), f('cpu-r9', 'Top de linha')],
  },
  {
    id: 'placa-mae', nome: 'Placa-mãe', categoria: 'Componente interno',
    sobre: 'Liga todas as peças: processador, memória, placas e cabos.',
    aceitas: ['placa mae', 'motherboard', 'mobo', 'placa principal'],
    fotos: [f('mb-basica', 'Básica'), f('mb-media', 'Intermediária'), f('mb-gamer', 'Gamer')],
  },
  {
    id: 'fonte', nome: 'Fonte de alimentação', categoria: 'Componente interno',
    sobre: 'Transforma a energia da tomada (corrente alternada) em corrente contínua para as peças.',
    aceitas: ['fonte', 'fonte de alimentacao', 'fonte atx', 'psu', 'fonte do pc', 'fonte do computador'],
    fotos: [f('psu-400', 'Simples'), f('psu-600', 'Intermediária'), f('psu-850', 'Potente')],
  },
  {
    id: 'cooler', nome: 'Cooler', categoria: 'Componente interno',
    sobre: 'Ventoinha com dissipador que tira o calor do processador.',
    aceitas: ['cooler', 'ventoinha', 'ventilador', 'fan', 'cooler do processador', 'water cooler', 'dissipador'],
    fotos: [f('cooler-box', 'Box, que vem com o processador'), f('cooler-torre', 'Torre'), f('water', 'Water cooler')],
  },
  {
    id: 'hd', nome: 'HD', categoria: 'Armazenamento',
    sobre: 'Guarda arquivos em discos magnéticos que giram. Tem muito espaço, mas é mais lento que o SSD.',
    aceitas: ['hd', 'hdd', 'disco rigido', 'hard disk', 'disco duro', 'hd interno', 'hd externo'],
    fotos: [f('hd-500', 'Visto de cima'), f('hd-1t', 'Outro modelo'), f('hd-2t', 'Com etiqueta')],
  },
  {
    id: 'ssd', nome: 'SSD', categoria: 'Armazenamento',
    sobre: 'Guarda arquivos em chips de memória flash. Sem peças que giram, é muito mais rápido que o HD.',
    aceitas: ['ssd', 'ssd nvme', 'nvme', 'ssd m2', 'm2', 'ssd sata', 'unidade de estado solido'],
    fotos: [f('ssd-240', 'SSD SATA'), f('ssd-480', 'Outro SATA'), f('nvme-1t', 'SSD M.2 NVMe')],
  },
  {
    id: 'placa-video', nome: 'Placa de vídeo', categoria: 'Componente interno',
    sobre: 'Processa as imagens (GPU) e manda o sinal para o monitor.',
    aceitas: ['placa de video', 'gpu', 'placa grafica', 'placa de video dedicada', 'placa gamer'],
    fotos: [f('gpu-basica', 'Básica'), f('gpu-media', 'Intermediária'), f('gpu-gamer', 'Gamer')],
  },
  {
    id: 'gabinete', nome: 'Gabinete', categoria: 'Estrutura do computador',
    sobre: 'A caixa que protege e organiza as peças. Muita gente chama de CPU, mas a CPU é o processador!',
    aceitas: ['gabinete', 'case', 'torre', 'gabinete gamer', 'caixa do computador'],
    fotos: [f('case-simples', 'Simples'), f('case-vidro', 'Com vidro'), f('case-gamer', 'Gamer com RGB')],
  },
];

export const PECA = new Map(PECAS.map((p) => [p.id, p]));
