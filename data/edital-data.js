/**
 * Edital Verticalizado GCM — Natal/RN e São José de Mipibu/RN
 * Organizado em camadas de prioridade para estudo direcionado.
 */

export const REVIEW_INTERVALS = [1, 7, 15, 30]; // dias: 24h, 7d, 15d, 30d

export function makeTopic(id, title, hasLei = false) {
  return {
    id,
    title,
    theory: false,
    leiSeca: false,
    hasLei,
    qTotal: 0,
    qCorrect: 0,
    notes: '',
    reviewStage: 0, // 0 = não agendado, 1 = 24h, 2 = 7d, 3 = 15d, 4 = 30d, 5 = recorrente 30d
    nextReviewDate: null,
    lastStudiedDate: null
  };
}

export const DEFAULT_EDITAL = [
  // ==================== CAMADA 1: NÚCLEO DURO ====================
  {
    id: 'port',
    name: 'Língua Portuguesa',
    shortName: 'Português',
    layer: 1,
    tag: 'Alta Incidência',
    leiUrl: '',
    topics: [
      makeTopic('p1', 'Interpretação e compreensão de textos', false),
      makeTopic('p2', 'Ortografia oficial e acentuação gráfica', false),
      makeTopic('p3', 'Classes de palavras e pronomes', false),
      makeTopic('p4', 'Concordância verbal e nominal', false),
      makeTopic('p5', 'Regência verbal/nominal e Crase', false),
      makeTopic('p6', 'Pontuação e emprego da vírgula', false),
      makeTopic('p7', 'Coesão, coerência e reescrita de frases', false)
    ]
  },
  {
    id: 'lei13022',
    name: 'Lei 13.022/2014 — Estatuto das GMs',
    shortName: 'Lei 13.022',
    layer: 1,
    tag: 'Essencial',
    leiUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l13022.htm',
    hasInternalReader: true,
    topics: [
      makeTopic('lg1', 'Disposições preliminares e Princípios mínimos (Arts. 1º–3º)', true),
      makeTopic('lg2', 'Competências gerais e específicas da GCM (Arts. 4º–5º)', true),
      makeTopic('lg3', 'Criação, limite de efetivo e investidura (Arts. 6º–10)', true),
      makeTopic('lg4', 'Capacitação, controle e prerrogativas (Arts. 11–18)', true),
      makeTopic('lg5', 'Vedações, representatividade e disposições finais (Arts. 19–23)', true)
    ]
  },
  {
    id: 'const',
    name: 'Direito Constitucional',
    shortName: 'Constitucional',
    layer: 1,
    tag: 'Núcleo Duro',
    leiUrl: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    topics: [
      makeTopic('dc1', 'Art. 5º — Direitos e Garantias Fundamentais', true),
      makeTopic('dc2', 'Direitos Sociais e Nacionalidade (Arts. 6º–13)', true),
      makeTopic('dc3', 'Art. 37 — Administração Pública (LIMPE e Acumulação)', true),
      makeTopic('dc4', 'Art. 144 e §8º — Segurança Pública e Guardas Municipais', true)
    ]
  },
  {
    id: 'penal',
    name: 'Direito Penal',
    shortName: 'Dir. Penal',
    layer: 1,
    tag: 'Núcleo Duro',
    leiUrl: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del2848compilado.htm',
    topics: [
      makeTopic('dp1', 'Aplicação da Lei Penal (anterioridade e tempo/lugar)', true),
      makeTopic('dp2', 'Conceito de crime, dolo/culpa e imputabilidade', true),
      makeTopic('dp3', 'Excludentes de ilicitude — Legítima Defesa e Estado de Necessidade', true),
      makeTopic('dp4', 'Crimes contra a Pessoa (homicídio, lesão, ameaça)', true),
      makeTopic('dp5', 'Crimes contra o Patrimônio (furto, roubo, dano)', true),
      makeTopic('dp6', 'Crimes contra a Administração Pública (peculato, concussão, desacato)', true)
    ]
  },

  // ==================== CAMADA 2: COMPLEMENTAR & MUNICIPAL ====================
  {
    id: 'rlm',
    name: 'Raciocínio Lógico e Matemática',
    shortName: 'RLM / Mat.',
    layer: 2,
    tag: '',
    leiUrl: '',
    topics: [
      makeTopic('r1', 'Porcentagem e Regra de Três (simples e composta)', false),
      makeTopic('r2', 'Razão, proporção e escala de plantão', false),
      makeTopic('r3', 'Proposições lógicas, conectivos e tabela-verdade', false),
      makeTopic('r4', 'Equivalências e negações (De Morgan e MANÉ)', false),
      makeTopic('r5', 'Conjuntos, diagramas lógicos e probabilidade', false)
    ]
  },
  {
    id: 'transito_mun',
    name: 'Legislação Municipal & Trânsito (CTB)',
    shortName: 'CTB & Municipal',
    layer: 2,
    tag: 'Natal / SJM',
    leiUrl: 'https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm',
    topics: [
      makeTopic('tm1', 'Sistema Nacional de Trânsito e competência municipal', true),
      makeTopic('tm2', 'Normas gerais de circulação e conduta', true),
      makeTopic('tm3', 'Sinalização, infrações e penalidades', true),
      makeTopic('tm4', 'Crimes de trânsito (Arts. 291–312 CTB)', true),
      makeTopic('tm5', 'Lei Orgânica e Estatuto do Servidor (Natal / SJM)', true)
    ]
  },
  {
    id: 'cpp_extra',
    name: 'Processo Penal & Leis Extravagantes',
    shortName: 'CPP & Leis',
    layer: 2,
    tag: 'Bloco Policial',
    leiUrl: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del3689compilado.htm',
    topics: [
      makeTopic('cp1', 'Prisão em Flagrante (Arts. 301–310 CPP)', true),
      makeTopic('cp2', 'Inquérito Policial, busca pessoal e domiciliar', true),
      makeTopic('cp3', 'Lei Maria da Penha (Lei 11.340/2006)', true),
      makeTopic('cp4', 'Estatuto do Desarmamento (Lei 10.826/2003)', true),
      makeTopic('cp5', 'Abuso de Autoridade (Lei 13.869/2019)', true),
      makeTopic('cp6', 'Lei de Drogas (Lei 11.343/2006 — uso e tráfico)', true)
    ]
  },

  // ==================== CAMADA 3: REVISÃO RÁPIDA ====================
  {
    id: 'info',
    name: 'Informática — Revisão Rápida',
    shortName: 'Informática',
    layer: 3,
    tag: 'Revisão rápida',
    leiUrl: '',
    topics: [
      makeTopic('i1', 'Windows, Linux e atalhos essenciais', false),
      makeTopic('i2', 'Pacote Office / LibreOffice (Writer e Calc)', false),
      makeTopic('i3', 'Redes, Internet, URLs e navegadores', false),
      makeTopic('i4', 'Segurança da Informação, malwares e phishing', false),
      makeTopic('i5', 'Backup e computação em nuvem', false)
    ]
  },
  {
    id: 'adm_rn',
    name: 'Dir. Administrativo & Atualidades RN',
    shortName: 'Adm. & RN',
    layer: 3,
    tag: 'Diferencial',
    leiUrl: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    topics: [
      makeTopic('a1', 'Princípios da Administração (LIMPE) e Poder de Polícia', true),
      makeTopic('a2', 'Atos administrativos e responsabilidade civil do Estado', false),
      makeTopic('a3', 'Geografia, história e segurança pública em Natal/RN', false)
    ]
  }
];

export function cloneDefaultEdital() {
  return JSON.parse(JSON.stringify(DEFAULT_EDITAL));
}
