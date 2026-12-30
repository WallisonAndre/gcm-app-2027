/**
 * Roteiro até a Posse (6 etapas), Checklist Documental, Radar RN,
 * Biblioteca Lei Seca Planalto e Perfis de Rotina Adaptativa.
 */

export const DEFAULT_CONCURSOS = [
  {
    id: 'c_natal',
    name: 'GCM Natal (RN)',
    role: 'Foco principal',
    status: 'Pré-edital · Previsto 2027',
    vagas: '~130+ vagas',
    obs: 'Prioridade em Lei 13.022, Português, Constitucional, Penal e TAF.'
  },
  {
    id: 'c_sjm',
    name: 'GCM São José de Mipibu (RN)',
    role: 'Concurso-treino',
    status: 'Autorizado',
    vagas: '23 vagas',
    obs: 'Referência prática para testar prova objetiva, psicológico e TAF.'
  }
];

export const DEFAULT_TIMELINE_STAGES = [
  {
    id: 'st1',
    order: 1,
    shortTitle: 'Pré-edital',
    title: '1. Pré-edital e base',
    subtitle: 'Fase atual · Estudo contínuo',
    done: false,
    milestones: [
      { id: 'm1_1', text: 'Concluir Camada 1 do Edital (Português, Lei 13.022, Const., Penal)', done: false },
      { id: 'm1_2', text: 'Ler toda a Lei 13.022/2014 marcando pontos cobrados', done: false },
      { id: 'm1_3', text: 'Atingir 2.000m no Cooper e 3 barras fixas como marco inicial', done: false },
      { id: 'm1_4', text: 'Separar os primeiros R$ 500 da reserva para taxas e exames', done: false }
    ],
    notes: ''
  },
  {
    id: 'st2',
    order: 2,
    shortTitle: 'Prova',
    title: '2. Inscrição e prova objetiva',
    subtitle: 'Execução de prova e gestão de tempo',
    done: false,
    milestones: [
      { id: 'm2_1', text: 'Ler o edital completo (requisitos, pesos e índices do TAF)', done: false },
      { id: 'm2_2', text: 'Efetuar inscrição e pagar taxa (ou solicitar isenção)', done: false },
      { id: 'm2_3', text: 'Realizar ao menos 4 simulados completos cronometrados', done: false },
      { id: 'm2_4', text: 'Confirmar local de prova e separar documento e caneta', done: false }
    ],
    notes: ''
  },
  {
    id: 'st3',
    order: 3,
    shortTitle: 'TAF',
    title: '3. Teste de Aptidão Física',
    subtitle: 'Etapa eliminatória',
    done: false,
    milestones: [
      { id: 'm3_1', text: 'Bater 2.400m em 12 min com margem de segurança', done: false },
      { id: 'm3_2', text: 'Cumprir barra, abdominal e flexão conforme execução do edital', done: false },
      { id: 'm3_3', text: 'Providenciar atestado médico específico para o TAF no prazo', done: false },
      { id: 'm3_4', text: 'Separar tênis testado, hidratação e documento com foto', done: false }
    ],
    notes: ''
  },
  {
    id: 'st4',
    order: 4,
    shortTitle: 'Médico',
    title: '4. Exames médicos e odontológicos',
    subtitle: 'Orçamento e validade de laudos',
    done: false,
    milestones: [
      { id: 'm4_1', text: 'Listar todos os exames exigidos no edital', done: false },
      { id: 'm4_2', text: 'Cotar clínicas ou rede pública para exames laboratoriais', done: false },
      { id: 'm4_3', text: 'Realizar avaliação odontológica, imagem e cardiológico', done: false },
      { id: 'm4_4', text: 'Conferir validade, assinaturas e carimbos em cada laudo', done: false }
    ],
    notes: ''
  },
  {
    id: 'st5',
    order: 5,
    shortTitle: 'Psico / IS',
    title: '5. Psicotécnico e investigação social',
    subtitle: 'Certidões e documentação civil',
    done: false,
    milestones: [
      { id: 'm5_1', text: 'Descansar adequadamente na véspera da avaliação psicológica', done: false },
      { id: 'm5_2', text: 'Emitir certidões negativas estadual, federal, eleitoral e militar', done: false },
      { id: 'm5_3', text: 'Preencher o formulário de investigação sem omissões', done: false },
      { id: 'm5_4', text: 'Protocolar toda a documentação dentro do prazo oficial', done: false }
    ],
    notes: ''
  },
  {
    id: 'st6',
    order: 6,
    shortTitle: 'Formação',
    title: '6. Curso de formação e posse',
    subtitle: 'Etapa final de ingresso',
    done: false,
    milestones: [
      { id: 'm6_1', text: 'Regularizar CNH A/B (quando exigida no edital)', done: false },
      { id: 'm6_2', text: 'Garantir reserva financeira para o primeiro mês de curso', done: false },
      { id: 'm6_3', text: 'Entregar documentação de posse na prefeitura', done: false },
      { id: 'm6_4', text: 'Assinar o termo de posse', done: false }
    ],
    notes: ''
  }
];

export const DEFAULT_DOCUMENTS = [
  { id: 'doc1', name: 'RG e CPF atualizados', category: 'Identificação', done: false, costEstimate: 0 },
  { id: 'doc2', name: 'Título de Eleitor e certidão de quitação eleitoral', category: 'Obrigatório', done: false, costEstimate: 0 },
  { id: 'doc3', name: 'Certificado de reservista ou dispensa', category: 'Obrigatório', done: false, costEstimate: 0 },
  { id: 'doc4', name: 'Certificado ou histórico de ensino médio completo', category: 'Escolaridade', done: false, costEstimate: 0 },
  { id: 'doc5', name: 'CNH categoria A/B (conforme edital)', category: 'Habilitação', done: false, costEstimate: 0 },
  { id: 'doc6', name: 'Certidões negativas criminais (TJRN, TRF5, Justiça Militar)', category: 'Investigação social', done: false, costEstimate: 0 },
  { id: 'doc7', name: 'Comprovante de residência recente', category: 'Identificação', done: false, costEstimate: 0 },
  { id: 'doc8', name: 'Atestado médico de aptidão para o TAF', category: 'Saúde / TAF', done: false, costEstimate: 120 },
  { id: 'doc9', name: 'Exames laboratoriais, cardiológicos e odonto', category: 'Exames médicos', done: false, costEstimate: 750 }
];

export const LEI_SECA_LINKS = [
  { title: 'Lei 13.022/2014', desc: 'Estatuto Geral das Guardas Municipais', url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l13022.htm', tag: 'Prioritária' },
  { title: 'Constituição Federal (1988)', desc: 'Arts. 5º, 37 e 144 (§8º Segurança Pública)', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm', tag: 'Núcleo' },
  { title: 'Código Penal (DL 2.848/40)', desc: 'Excludentes, Pessoa, Patrimônio e Adm. Pública', url: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del2848compilado.htm', tag: 'Penal' },
  { title: 'Código de Processo Penal', desc: 'Inquérito, flagrante (Arts. 301–310) e busca', url: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del3689compilado.htm', tag: 'Processo' },
  { title: 'CTB — Lei 9.503/1997', desc: 'Circulação, infrações e crimes de trânsito', url: 'https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm', tag: 'Trânsito' },
  { title: 'Lei Maria da Penha (11.340/06)', desc: 'Violência doméstica e medidas protetivas', url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/lei/l11340.htm', tag: 'Especial' },
  { title: 'Desarmamento (10.826/03)', desc: 'Posse, porte e crimes de armas de fogo', url: 'https://www.planalto.gov.br/ccivil_03/leis/2003/l10.826.htm', tag: 'Especial' },
  { title: 'Abuso de Autoridade (13.869/19)', desc: 'Crimes praticados por agentes públicos', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2019/lei/l13869.htm', tag: 'Especial' }
];

export const ROUTINE_PROFILES = {
  corrido: {
    id: 'corrido',
    label: 'Corrido',
    range: '1h–2h',
    dailyGoalMinutes: 90,
    desc: 'Dia intenso de trabalho: foco mínimo viável e pausas curtas de 5–15 min.'
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    range: '3h–4h',
    dailyGoalMinutes: 210,
    desc: 'Equilíbrio entre rotina de trabalho, núcleo principal e treino físico.'
  },
  folga: {
    id: 'folga',
    label: 'Folga',
    range: '6h',
    dailyGoalMinutes: 360,
    desc: 'Dia livre: blocos extensos, simulado completo e treino TAF.'
  }
};

export const DEFAULT_SCHEDULES = {
  corrido: [
    { day: 'Segunda', blocks: [
      { text: 'Rotina de trabalho (turno principal)', type: 'work', done: false },
      { text: 'Pausa 10m: Flashcards Lei 13.022', type: 'intervalo', done: false },
      { text: '1h Português + 30m Questões Lei 13.022', type: 'study', done: false },
      { text: 'TAF: Corrida leve 20 min', type: 'taf', done: false }
    ]},
    { day: 'Terça', blocks: [
      { text: 'Rotina de trabalho (turno principal)', type: 'work', done: false },
      { text: 'Pausa 10m: 5 questões rápidas', type: 'intervalo', done: false },
      { text: '1h Dir. Constitucional (Art. 5º/144) + 30m revisão', type: 'study', done: false }
    ]},
    { day: 'Quarta', blocks: [
      { text: 'Rotina de trabalho (turno principal)', type: 'work', done: false },
      { text: '1h Dir. Penal + 30m questões', type: 'study', done: false },
      { text: 'TAF: Barra fixa, abdominal e flexão', type: 'taf', done: false }
    ]},
    { day: 'Quinta', blocks: [
      { text: 'Rotina de trabalho (turno principal)', type: 'work', done: false },
      { text: 'Pausa 10m: 3 artigos da Lei 13.022', type: 'intervalo', done: false },
      { text: '1h RLM / CTB + 30m revisão', type: 'study', done: false }
    ]},
    { day: 'Sexta', blocks: [
      { text: 'Rotina de trabalho (turno intenso)', type: 'work', done: false },
      { text: '1h Português + 30m Informática rápida', type: 'study', done: false },
      { text: 'TAF: Corrida em ritmo forte', type: 'taf', done: false }
    ]},
    { day: 'Sábado', blocks: [
      { text: 'Rotina de trabalho (turno reduzido)', type: 'work', done: false },
      { text: 'Pausa 10m: Flashcards SRS', type: 'intervalo', done: false },
      { text: '1h30 Revisão espaçada e erros', type: 'study', done: false }
    ]},
    { day: 'Domingo', blocks: [
      { text: 'Simulado rápido (20 questões) + correção', type: 'study', done: false },
      { text: 'Descanso e alongamento', type: 'taf', done: false }
    ]}
  ],
  normal: [
    { day: 'Segunda', blocks: [
      { text: '1h30 Português + 1h30 Lei 13.022/14', type: 'study', done: false },
      { text: 'TAF: Corrida 12 min (Cooper) + alongamento', type: 'taf', done: false },
      { text: 'Rotina de trabalho (tarde/noite)', type: 'work', done: false },
      { text: 'Pausa 10m: Flashcards pendentes', type: 'intervalo', done: false }
    ]},
    { day: 'Terça', blocks: [
      { text: '2h Dir. Constitucional + 1h30 RLM', type: 'study', done: false },
      { text: 'TAF: Barra fixa, abdominal e flexão', type: 'taf', done: false },
      { text: 'Rotina de trabalho (tarde/noite)', type: 'work', done: false }
    ]},
    { day: 'Quarta', blocks: [
      { text: '2h Dir. Penal + 1h30 questões CPP e leis', type: 'study', done: false },
      { text: 'Rotina de trabalho (tarde/noite)', type: 'work', done: false }
    ]},
    { day: 'Quinta', blocks: [
      { text: '1h30 CTB / Municipal + 2h Português', type: 'study', done: false },
      { text: 'TAF: Corrida intervalada (tiros 400m)', type: 'taf', done: false },
      { text: 'Rotina de trabalho (tarde/noite)', type: 'work', done: false }
    ]},
    { day: 'Sexta', blocks: [
      { text: '1h30 Lei 13.022 + 1h Dir. Adm + 30m Informática', type: 'study', done: false },
      { text: 'Rotina de trabalho (tarde/noite)', type: 'work', done: false }
    ]},
    { day: 'Sábado', blocks: [
      { text: 'Rotina de trabalho (manhã/tarde)', type: 'work', done: false },
      { text: '2h Revisão geral, flashcards e lei seca', type: 'study', done: false },
      { text: 'TAF: Teste de barra, flexão e abdominal', type: 'taf', done: false }
    ]},
    { day: 'Domingo', blocks: [
      { text: '3h Simulado completo + caderno de erros', type: 'study', done: false },
      { text: 'Descanso', type: 'taf', done: false }
    ]}
  ],
  folga: [
    { day: 'Segunda', blocks: [
      { text: '2h Português + 2h Lei 13.022 + 2h Constitucional', type: 'study', done: false },
      { text: 'TAF: Corrida 12 min + barra fixa', type: 'taf', done: false }
    ]},
    { day: 'Terça', blocks: [
      { text: '2h Dir. Penal + 2h CPP/Leis + 2h RLM', type: 'study', done: false },
      { text: 'TAF: Flexão, abdominal e core', type: 'taf', done: false }
    ]},
    { day: 'Quarta', blocks: [
      { text: '2h CTB/Municipal + 2h Português + 2h questões', type: 'study', done: false },
      { text: 'TAF: Corrida de resistência (5 km leve)', type: 'taf', done: false }
    ]},
    { day: 'Quinta', blocks: [
      { text: '2h Constitucional + 2h Penal + 2h lei seca', type: 'study', done: false },
      { text: 'TAF: Barra fixa e flexão', type: 'taf', done: false }
    ]},
    { day: 'Sexta', blocks: [
      { text: '2h Camada 1 + 2h Camada 2 + 1h Informática + 1h flashcards', type: 'study', done: false },
      { text: 'Compromissos pessoais (opcional)', type: 'work', done: false }
    ]},
    { day: 'Sábado', blocks: [
      { text: '3h Bateria de questões + 2h Lei 13.022 + 1h erros', type: 'study', done: false },
      { text: 'TAF: Simulado geral das 4 provas', type: 'taf', done: false }
    ]},
    { day: 'Domingo', blocks: [
      { text: '4h Simulado oficial + correção + flashcards', type: 'study', done: false },
      { text: 'Descanso total', type: 'taf', done: false }
    ]}
  ]
};

export function cloneRoadmapDefaults() {
  return {
    concursos: JSON.parse(JSON.stringify(DEFAULT_CONCURSOS)),
    timeline: JSON.parse(JSON.stringify(DEFAULT_TIMELINE_STAGES)),
    documents: JSON.parse(JSON.stringify(DEFAULT_DOCUMENTS)),
    schedules: JSON.parse(JSON.stringify(DEFAULT_SCHEDULES))
  };
}
