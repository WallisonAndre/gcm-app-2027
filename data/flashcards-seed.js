/**
 * 28 Flashcards essenciais pré-populados para GCM (SRS estilo Anki SM-2)
 */

const base = (id, subjectId, subject, front, back) => ({
  id,
  subjectId,
  subject,
  front,
  back,
  ease: 2.5,
  interval: 0,
  reps: 0,
  lapses: 0,
  dueDate: null,
  createdAt: '2026-12-01'
});

export const SEED_FLASHCARDS = [
  // Lei 13.022/2014 (8 cards)
  base(
    'fc_l1',
    'lei13022',
    'Lei 13.022/2014',
    'Quais são os 5 princípios mínimos de atuação das Guardas Municipais (Art. 3º)?',
    '1) Proteção dos direitos humanos fundamentais, do exercício da cidadania e das liberdades públicas;\n2) Preservação da vida, redução do sofrimento e diminuição das perdas;\n3) Patrulhamento preventivo;\n4) Compromisso com a evolução social da comunidade;\n5) Uso progressivo da força.'
  ),
  base(
    'fc_l2',
    'lei13022',
    'Lei 13.022/2014',
    'Qual é a competência GERAL das Guardas Municipais (Art. 4º) e quais bens abrange?',
    'A proteção de bens, serviços, logradouros públicos municipais e instalações do Município.\n\nParágrafo único: Os bens mencionados abrangem os de uso comum, os de uso especial e os dominiais.'
  ),
  base(
    'fc_l3',
    'lei13022',
    'Lei 13.022/2014',
    'Segundo o Art. 5º, XIV da Lei 13.022/14, o que a GCM faz diante de flagrante delito?',
    'Encaminhar ao delegado de polícia, diante de flagrante delito, o autor da infração, preservando o local do crime, quando possível e sempre que necessário.'
  ),
  base(
    'fc_l4',
    'lei13022',
    'Lei 13.022/2014',
    'Qual é o limite máximo do efetivo da Guarda Municipal conforme a população (Art. 7º)?',
    '• Até 50.000 hab.: até 0,4% da população;\n• Entre 50.000 e 500.000 hab.: até 0,3% (não podendo ser inferior ao limite da faixa anterior);\n• Acima de 500.000 hab.: até 0,2% (idem: não pode ser inferior à faixa anterior).\n\nEx.: Natal/RN (>500 mil hab.) segue teto de 0,2% com piso garantido da faixa anterior.'
  ),
  base(
    'fc_l5',
    'lei13022',
    'Lei 13.022/2014',
    'Quais são os 6 requisitos básicos para investidura na Guarda Municipal (Art. 10)?',
    '1) Nacionalidade brasileira;\n2) Gozo dos direitos políticos;\n3) Quitação com as obrigações militares e eleitorais;\n4) Nível médio completo de escolaridade;\n5) Idade mínima de 18 anos;\n6) Aptidão física, mental e psicológica + idoneidade moral comprovada por investigação social e certidões.'
  ),
  base(
    'fc_l6',
    'lei13022',
    'Lei 13.022/2014',
    'Quando é obrigatória a criação de CORREGEDORIA própria na GCM (Art. 13)? E a Ouvidoria?',
    '• Corregedoria própria e independente: obrigatória para GMs com efetivo SUPERIOR a 50 servidores OU em todas que utilizem arma de fogo.\n• Ouvidoria: órgão permanente, autônomo e independente para TODAS as GMs (para receber denúncias, reclamações e elogios).'
  ),
  base(
    'fc_l7',
    'lei13022',
    'Lei 13.022/2014',
    'Os cargos em comissão das Guardas Municipais devem ser ocupados por quem (Art. 15)?',
    'Por membros EFETIVOS do quadro de carreira da própria Guarda Municipal!\n\nPegadinha: Nos primeiros 4 anos de funcionamento, pode ser dirigida por profissional estranho aos quadros, preferencialmente com experiência ou formação na área de segurança ou defesa social.'
  ),
  base(
    'fc_l8',
    'lei13022',
    'Lei 13.022/2014',
    'Qual é a vedação expressa no Art. 19 da Lei 13.022/2014 sobre a estrutura da GCM?',
    'A estrutura hierárquica da guarda municipal NÃO pode utilizar denominação idêntica à das forças militares (ex.: soldado, cabo, sargento, tenente, capitão), quanto aos postos e graduações, títulos, uniformes, distintivos e condecorações.'
  ),

  // Direito Constitucional (6 cards)
  base(
    'fc_c1',
    'const',
    'Dir. Constitucional',
    'O que estabelece o Art. 144, § 8º da Constituição Federal?',
    'Os Municípios poderão constituir guardas municipais destinadas à proteção de seus bens, serviços e instalações, conforme dispuser a lei.'
  ),
  base(
    'fc_c2',
    'const',
    'Dir. Constitucional',
    'Quais órgãos compõem o rol do Art. 144 da CF/88 (Segurança Pública)?',
    'I - Polícia Federal;\nII - Polícia Rodoviária Federal;\nIII - Polícia Ferroviária Federal;\nIV - Polícias Civis;\nV - Polícias Militares e Corpos de Bombeiros Militares;\nVI - Polícias Penais (federal, estaduais e distrital — EC 104/2019).\n\n(As Guardas Municipais aparecem no § 8º do Art. 144.)'
  ),
  base(
    'fc_c3',
    'const',
    'Dir. Constitucional',
    'Em quais hipóteses alguém pode entrar na casa sem consentimento do morador (Art. 5º, XI)?',
    '• A QUALQUER HORA (dia ou noite): flagrante delito, desastre, ou para prestar socorro;\n• SOMENTE DURANTE O DIA: por determinação judicial.'
  ),
  base(
    'fc_c4',
    'const',
    'Dir. Constitucional',
    'Macete RAÇÃO vs 3TH (Art. 5º, XLII–XLIV): quais crimes são imprescritíveis e inafiançáveis?',
    '• IMPRESCRITÍVEIS + INAFIANÇÁVEIS (RAÇÃO): Racismo e Ação de grupos armados (civis ou militares) contra a ordem constitucional e o Estado Democrático.\n• INAFIANÇÁVEIS + INSUSCETÍVEIS DE GRAÇA/ANISTIA (3TH): Tortura, Tráfico, Terrorismo e Hediondos (mas são prescritíveis!).'
  ),
  base(
    'fc_c5',
    'const',
    'Dir. Constitucional',
    'Diferencie Habeas Corpus, Habeas Data e Mandado de Segurança (Art. 5º).',
    '• HC (gratuito): protege liberdade de locomoção.\n• HD (gratuito): assegura conhecimento ou retificação de informações pessoais em bancos públicos.\n• MS (pago, salvo lei): protege direito líquido e certo não amparado por HC ou HD.'
  ),
  base(
    'fc_c6',
    'const',
    'Dir. Constitucional',
    'Quais são os 5 princípios expressos do Art. 37 da CF/88 (LIMPE)?',
    'Legalidade, Impessoalidade, Moralidade, Publicidade e Eficiência.\n\n(Eficiência foi incluída pela Emenda Constitucional nº 19/1998.)'
  ),

  // Direito Penal & CPP (7 cards)
  base(
    'fc_p1',
    'penal',
    'Dir. Penal',
    'Quais são as 4 excludentes de ilicitude do Art. 23 do Código Penal?',
    '1) Estado de necessidade;\n2) Legítima defesa;\n3) Estrito cumprimento de dever legal;\n4) Exercício regular de direito.\n\nObs.: O agente responde pelo excesso doloso ou culposo.'
  ),
  base(
    'fc_p2',
    'penal',
    'Dir. Penal',
    'Quais os requisitos da Legítima Defesa (Art. 25 CP)? E o parágrafo único sobre agentes?',
    'Usar moderadamente dos meios necessários para repelir injusta agressão, atual ou iminente, a direito seu ou de outrem.\n\nParágrafo único (Pacote Anticrime): também age em legítima defesa o agente de segurança pública que repele agressão ou risco de agressão a vítima mantida refém durante a prática de crimes.'
  ),
  base(
    'fc_p3',
    'penal',
    'Dir. Penal',
    'No Peculato Culposo (Art. 312, § 3º CP), qual o efeito da reparação do dano?',
    '• Antes da sentença irrecorrível: EXTINGUE a punibilidade.\n• Após a sentença irrecorrível: REDUZ de metade a pena imposta.\n\nPegadinha: isso vale APENAS para o peculato CULPOSO, nunca para o doloso!'
  ),
  base(
    'fc_p4',
    'penal',
    'Dir. Penal',
    'Qual a diferença central entre Concussão (Art. 316) e Corrupção Passiva (Art. 317)?',
    '• Concussão: verbo EXIGIR vantagem indevida (há imposição/coação).\n• Corrupção Passiva: verbos SOLICITAR, RECEBER ou ACEITAR promessa de vantagem indevida.\n\nObs.: Ambos exigem razão da função (ainda que fora dela ou antes de assumi-la).'
  ),
  base(
    'fc_p5',
    'penal',
    'Dir. Penal',
    'O que caracteriza o crime de Prevaricação (Art. 319 CP)?',
    'Retardar ou deixar de praticar, indevidamente, ato de ofício, ou praticá-lo contra disposição expressa de lei, para satisfazer INTERESSE OU SENTIMENTO PESSOAL.\n\nPegadinha: se for cedendo a pedido/influência de outrem, é Corrupção Passiva Privilegiada (Art. 317, §2º).'
  ),
  base(
    'fc_p6',
    'penal',
    'Dir. Penal',
    'Diferencie Resistência (Art. 329), Desobediência (Art. 330) e Desacato (Art. 331).',
    '• Resistência: opor-se à execução de ato legal mediante VIOLÊNCIA ou AMEAÇA.\n• Desobediência: descumprir ordem legal de funcionário público (sem violência/ameaça).\n• Desacato: menosprezar/humilhar funcionário público no exercício da função ou em razão dela.'
  ),
  base(
    'fc_p7',
    'cpp_extra',
    'Proc. Penal',
    'Quem PODE e quem DEVE prender em flagrante delito (Art. 301 CPP)?',
    '• Qualquer do povo PODE (flagrante facultativo).\n• Autoridades policiais e seus agentes DEVEM (flagrante obrigatório).'
  ),

  // Língua Portuguesa (5 cards)
  base(
    'fc_pt1',
    'port',
    'Português',
    'Quando a CRASE é SEMPRE proibida? Cite 4 casos clássicos de prova.',
    '1) Antes de VERBO ("começou a correr");\n2) Antes de palavra MASCULINA ("andou a pé");\n3) Antes de artigo indefinido ("foi a uma festa");\n4) Entre palavras repetidas ("dia a dia", "cara a cara").'
  ),
  base(
    'fc_pt2',
    'port',
    'Português',
    'Resuma o uso dos 4 "porquês" de forma rápida.',
    '• Porque (junto sem acento): resposta / explicação / causa ("pois").\n• Por que (separado sem acento): pergunta direta/indireta ou "pelo qual".\n• Por quê (separado com acento): antes de pausa / fim de frase.\n• Porquê (junto com acento): substantivo ("o motivo").'
  ),
  base(
    'fc_pt3',
    'port',
    'Português',
    'Como fica a concordância do verbo HAVER no sentido de "existir" ou tempo decorrido?',
    'Fica SEMPRE NO SINGULAR (é verbo impessoal, não tem sujeito!).\nEx.: "Havia muitos candidatos na pista" (correto) / "Faz dois meses" (correto).\n\nJá o verbo EXISTIR concorda normalmente: "Existiam muitos candidatos".'
  ),
  base(
    'fc_pt4',
    'port',
    'Português',
    'Qual a diferença de regência do verbo ASSISTIR em "ver" vs "ajudar"?',
    '• Sentido de VER/PRESENCIAR (VTI): exige preposição "a" → "Assistiu ao jogo".\n• Sentido de AJUDAR/SOCORRER (VTD): sem preposição → "A GCM assistiu o cidadão".'
  ),
  base(
    'fc_pt5',
    'port',
    'Português',
    'Pode separar sujeito e verbo com apenas uma vírgula?',
    'NUNCA! É proibido separar sujeito de predicado ou verbo de seu complemento direto com apenas uma vírgula.\n\n(Duas vírgulas podem existir apenas para isolar um termo intercalado no meio da frase.)'
  ),

  // RLM & CTB (2 cards)
  base(
    'fc_r1',
    'rlm',
    'RLM / Matemática',
    'Qual é a negação da condicional "Se P, então Q" (Macete MANÉ)?',
    'MANTÉM a primeira E NEGA a segunda: ¬(P → Q) ≡ P ∧ ¬Q.\n\nEx.: "Se corro todo dia, então passo no TAF" → Negação: "Corro todo dia E NÃO passo no TAF".\n(Nunca use "Se... então" na negação de condicional!)'
  ),
  base(
    'fc_t1',
    'transito_mun',
    'CTB / Trânsito',
    'O que configura o crime de embriaguez ao volante (Art. 306 CTB)?',
    'Conduzir veículo com capacidade psicomotora alterada em razão de álcool ou outra substância psicoativa.\n\nComprova-se por: concentração ≥ 6 dg/L de sangue OU ≥ 0,3 mg/L de ar alveolar (bafômetro), OU sinais notórios de alteração psicomotora (vídeo, testemunhas, exame).'
  )
];

export function cloneSeedFlashcards() {
  return JSON.parse(JSON.stringify(SEED_FLASHCARDS));
}
