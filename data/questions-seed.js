/**
 * 24 Questões comentadas nível concurso GCM (Lei 13.022, Constitucional, Penal, Português e RLM)
 * Cada questão possui answerIndex (0..3), lawRef e explanation completa.
 */

export const SEED_QUESTIONS = [
  // ============ LEI 13.022/2014 (6 questões) ============
  {
    id: 'q_l1',
    subjectId: 'lei13022',
    subject: 'Lei 13.022/2014',
    difficulty: 'Média',
    statement: 'De acordo com o Art. 3º da Lei nº 13.022/2014 (Estatuto Geral das Guardas Municipais), NÃO constitui princípio mínimo de atuação das guardas municipais:',
    options: [
      'Proteção dos direitos humanos fundamentais, do exercício da cidadania e das liberdades públicas.',
      'Patrulhamento ostensivo repressivo e investigação criminal complementar.',
      'Preservação da vida, redução do sofrimento e diminuição das perdas.',
      'Uso progressivo da força.'
    ],
    answerIndex: 1,
    lawRef: 'Art. 3º, Lei 13.022/2014',
    explanation: 'Os 5 princípios mínimos do Art. 3º são: I) proteção dos direitos humanos fundamentais; II) preservação da vida, redução do sofrimento e diminuição das perdas; III) patrulhamento PREVENTIVO (não ostensivo repressivo nem investigação criminal); IV) compromisso com a evolução social da comunidade; V) uso progressivo da força.'
  },
  {
    id: 'q_l2',
    subjectId: 'lei13022',
    subject: 'Lei 13.022/2014',
    difficulty: 'Fácil',
    statement: 'Nos termos do Art. 4º da Lei nº 13.022/2014, é competência geral das guardas municipais a proteção de bens, serviços, logradouros públicos municipais e instalações do Município. Esses bens abrangem:',
    options: [
      'Apenas os bens de uso especial e as repartições da Prefeitura.',
      'Apenas os bens dominiais e os logradouros públicos.',
      'Os bens de uso comum, os de uso especial e os dominiais.',
      'Bens municipais e estaduais localizados na região metropolitana.'
    ],
    answerIndex: 2,
    lawRef: 'Art. 4º, parágrafo único, Lei 13.022/2014',
    explanation: 'O parágrafo único do Art. 4º é literal e cai muito: os bens mencionados no caput abrangem os bens de uso comum (praças, ruas), os de uso especial (escolas, postos de saúde) e os dominiais (patrimônio disponível do Município).'
  },
  {
    id: 'q_l3',
    subjectId: 'lei13022',
    subject: 'Lei 13.022/2014',
    difficulty: 'Média',
    statement: 'Considerando as competências específicas das Guardas Municipais (Art. 5º da Lei 13.022/2014), assinale a alternativa CORRETA:',
    options: [
      'Diante de flagrante delito, a GCM deve encaminhar o autor ao delegado de polícia, preservando o local do crime, quando possível e sempre que necessário.',
      'A GCM é proibida de exercer competências de trânsito, ainda que conferidas em vias municipais.',
      'A GCM somente pode atuar em eventos públicos quando houver decretação de estado de emergência.',
      'A GCM exerce atividade de polícia judiciária estadual nos crimes patrimoniais.'
    ],
    answerIndex: 0,
    lawRef: 'Art. 5º, VI e XIV, Lei 13.022/2014',
    explanation: 'O inciso XIV prevê exatamente o encaminhamento do autor ao delegado de polícia em flagrante delito e a preservação do local do crime. Além disso, o inciso VI autoriza competências de trânsito nas vias municipais (ou concorrentemente mediante convênio).'
  },
  {
    id: 'q_l4',
    subjectId: 'lei13022',
    subject: 'Lei 13.022/2014',
    difficulty: 'Difícil',
    statement: 'Segundo o Art. 7º da Lei nº 13.022/2014, em Municípios com mais de 500.000 habitantes (como Natal/RN), qual é o limite percentual máximo de efetivo da Guarda Municipal?',
    options: [
      '0,5% da população.',
      '0,4% da população.',
      '0,3% da população.',
      '0,2% da população, respeitado o piso da faixa anterior.'
    ],
    answerIndex: 3,
    lawRef: 'Art. 7º, III e parágrafo único, Lei 13.022/2014',
    explanation: 'Os limites são: até 50 mil hab. → 0,4%; entre 50 mil e 500 mil → 0,3%; acima de 500 mil → 0,2%. Em todas as faixas, o parágrafo único garante que se houver redução populacional ou mudança de faixa, não pode ser inferior ao limite da faixa anterior.'
  },
  {
    id: 'q_l5',
    subjectId: 'lei13022',
    subject: 'Lei 13.022/2014',
    difficulty: 'Fácil',
    statement: 'Assinale a alternativa que apresenta um requisito básico para investidura em cargo público na Guarda Municipal, conforme o Art. 10 da Lei 13.022/2014:',
    options: [
      'Idade mínima de 21 anos e ensino superior completo.',
      'Nível médio completo de escolaridade e idade mínima de 18 anos.',
      'Experiência mínima de 2 anos em segurança privada.',
      'Nacionalidade exclusivamente nata.'
    ],
    answerIndex: 1,
    lawRef: 'Art. 10, Lei 13.022/2014',
    explanation: 'O Estatuto exige nacionalidade brasileira (nata ou naturalizada, salvo lei específica), gozo dos direitos políticos, quitação militar e eleitoral, nível médio completo, idade mínima de 18 anos, aptidão física/mental/psicológica e idoneidade moral.'
  },
  {
    id: 'q_l6',
    subjectId: 'lei13022',
    subject: 'Lei 13.022/2014',
    difficulty: 'Média',
    statement: 'A respeito do controle interno/externo e das vedações na Lei nº 13.022/2014, marque a opção CORRETA:',
    options: [
      'A corregedoria própria é obrigatória apenas quando o efetivo for superior a 500 servidores.',
      'A ouvidoria é facultativa para guardas municipais que não utilizem arma de fogo.',
      'A estrutura hierárquica da GCM não pode utilizar denominação idêntica à das forças militares quanto aos postos e graduações.',
      'Os cargos em comissão da GCM devem ser ocupados exclusivamente por servidores externos à corporação.'
    ],
    answerIndex: 2,
    lawRef: 'Arts. 13, 15 e 19, Lei 13.022/2014',
    explanation: 'O Art. 19 veda denominações idênticas às forças militares. A corregedoria é obrigatória quando o efetivo for SUPERIOR a 50 servidores ou em TODAS que utilizem arma de fogo. A ouvidoria é obrigatória e independente para todas. Os cargos em comissão são ocupados por membros efetivos da carreira (Art. 15).'
  },

  // ============ DIREITO CONSTITUCIONAL (5 questões) ============
  {
    id: 'q_c1',
    subjectId: 'const',
    subject: 'Dir. Constitucional',
    difficulty: 'Fácil',
    statement: 'Conforme o Art. 144, § 8º da Constituição Federal de 1988, os Municípios poderão constituir guardas municipais destinadas:',
    options: [
      'Ao policiamento ostensivo rodoviário federal.',
      'À proteção de seus bens, serviços e instalações, conforme dispuser a lei.',
      'À apuração de infrações penais de menor potencial ofensivo.',
      'À execução exclusiva da defesa civil estadual.'
    ],
    answerIndex: 1,
    lawRef: 'Art. 144, § 8º, CF/88',
    explanation: 'Texto literal do § 8º do Art. 144 da CF/88: "Os Municípios poderão constituir guardas municipais destinadas à proteção de seus bens, serviços e instalações, conforme dispuser a lei."'
  },
  {
    id: 'q_c2',
    subjectId: 'const',
    subject: 'Dir. Constitucional',
    difficulty: 'Média',
    statement: 'Após a Emenda Constitucional nº 104/2019, passaram a constar expressamente no rol dos órgãos de segurança pública dos incisos do Art. 144 da CF/88:',
    options: [
      'As Guardas Portuárias Federais.',
      'As Polícias Penais federal, estaduais e distrital.',
      'As Polícias Legislativas Municipais.',
      'A Força Nacional de Segurança Pública.'
    ],
    answerIndex: 1,
    lawRef: 'Art. 144, VI, CF/88',
    explanation: 'A EC 104/2019 incluiu o inciso VI no Art. 144: "polícias penais federal, estaduais e distrital", responsáveis pela segurança dos estabelecimentos penais.'
  },
  {
    id: 'q_c3',
    subjectId: 'const',
    subject: 'Dir. Constitucional',
    difficulty: 'Fácil',
    statement: 'Sobre a inviolabilidade do domicílio (Art. 5º, XI da CF/88), um agente público pode ingressar na casa de um morador SEM o seu consentimento:',
    options: [
      'Por determinação judicial, inclusive durante a noite.',
      'Apenas mediante ordem judicial expedida pelo Ministério Público.',
      'Em caso de flagrante delito, desastre ou para prestar socorro, a qualquer hora do dia ou da noite.',
      'Em qualquer hipótese durante o horário comercial.'
    ],
    answerIndex: 2,
    lawRef: 'Art. 5º, XI, CF/88',
    explanation: 'A entrada sem consentimento é permitida a qualquer hora em caso de flagrante delito, desastre ou para prestar socorro. Por determinação judicial, SOMENTE durante o dia.'
  },
  {
    id: 'q_c4',
    subjectId: 'const',
    subject: 'Dir. Constitucional',
    difficulty: 'Média',
    statement: 'De acordo com o Art. 5º da Constituição Federal, são crimes IMPRESCRITÍVEIS e INAFIANÇÁVEIS:',
    options: [
      'Tráfico ilícito de entorpecentes e tortura.',
      'Terrorismo e crimes hediondos.',
      'A prática do racismo e a ação de grupos armados contra a ordem constitucional e o Estado Democrático.',
      'Homicídio qualificado e peculato.'
    ],
    answerIndex: 2,
    lawRef: 'Art. 5º, XLII e XLIV, CF/88',
    explanation: 'Macete RAÇÃO = Imprescritíveis + Inafiançáveis (Racismo e Ação de grupos armados). Já 3TH (Tortura, Tráfico, Terrorismo e Hediondos) são inafiançáveis e insuscetíveis de graça ou anistia, mas NÃO são imprescritíveis.'
  },
  {
    id: 'q_c5',
    subjectId: 'const',
    subject: 'Dir. Constitucional',
    difficulty: 'Fácil',
    statement: 'Qual princípio expresso no Art. 37, caput, da CF/88 foi acrescentado pela Emenda Constitucional nº 19/1998?',
    options: [
      'Legalidade.',
      'Impessoalidade.',
      'Moralidade.',
      'Eficiência.'
    ],
    answerIndex: 3,
    lawRef: 'Art. 37, caput, CF/88',
    explanation: 'Os princípios originais de 1988 eram LIMP (Legalidade, Impessoalidade, Moralidade e Publicidade). A EC 19/1998 (Reforma Administrativa) acrescentou o "E" de Eficiência, formando o LIMPE.'
  },

  // ============ DIREITO PENAL (5 questões) ============
  {
    id: 'q_p1',
    subjectId: 'penal',
    subject: 'Dir. Penal',
    difficulty: 'Fácil',
    statement: 'De acordo com o Art. 25 do Código Penal, entende-se em legítima defesa quem:',
    options: [
      'Reage de forma ilimitada contra ofensa moral passada.',
      'Usa moderadamente dos meios necessários para repelir injusta agressão, atual ou iminente, a direito seu ou de outrem.',
      'Pratica fato típico para salvar direito próprio de perigo atual causado por força da natureza.',
      'Atua por ordem de superior hierárquico em qualquer circunstância.'
    ],
    answerIndex: 1,
    lawRef: 'Art. 25, Código Penal',
    explanation: 'A alternativa B traz a definição exata da legítima defesa (Art. 25). A alternativa C define estado de necessidade (Art. 24), não legítima defesa.'
  },
  {
    id: 'q_p2',
    subjectId: 'penal',
    subject: 'Dir. Penal',
    difficulty: 'Média',
    statement: 'Um servidor público deixa, por negligência, a chave da sala de equipamentos sobre o balcão, permitindo que um terceiro furte um rádio comunicador. O servidor praticou peculato culposo. Se ele reparar o dano ANTES da sentença irrecorrível:',
    options: [
      'A pena será reduzida pela metade.',
      'Extingue-se a punibilidade.',
      'Nada muda, pois crimes contra a Administração não admitem benefício.',
      'O crime é convertido em furto simples.'
    ],
    answerIndex: 1,
    lawRef: 'Art. 312, § 3º, Código Penal',
    explanation: 'No peculato CULPOSO: reparação do dano ANTES da sentença irrecorrível extingue a punibilidade; se APÓS a sentença irrecorrível, reduz a pena imposta de metade.'
  },
  {
    id: 'q_p3',
    subjectId: 'penal',
    subject: 'Dir. Penal',
    difficulty: 'Média',
    statement: 'Agente público que, em razão da função, EXIGE vantagem indevida de um comerciante para não autuá-lo comete o crime de:',
    options: [
      'Corrupção ativa.',
      'Corrupção passiva.',
      'Concussão.',
      'Excesso de exação.'
    ],
    answerIndex: 2,
    lawRef: 'Art. 316, Código Penal',
    explanation: 'O núcleo "EXIGIR" caracteriza a Concussão (Art. 316). Se o verbo fosse solicitar, receber ou aceitar promessa, seria Corrupção Passiva (Art. 317). Excesso de exação (§1º) ocorre quando exige tributo ou contribuição social indevida.'
  },
  {
    id: 'q_p4',
    subjectId: 'penal',
    subject: 'Dir. Penal',
    difficulty: 'Média',
    statement: 'Retardar ou deixar de praticar, indevidamente, ato de ofício para satisfazer interesse ou sentimento pessoal configura:',
    options: [
      'Prevaricação.',
      'Advocacia administrativa.',
      'Condescendência criminosa.',
      'Desobediência.'
    ],
    answerIndex: 0,
    lawRef: 'Art. 319, Código Penal',
    explanation: 'Prevaricação (Art. 319) exige a finalidade especial "para satisfazer interesse ou sentimento pessoal". Condescendência criminosa (Art. 320) é deixar por indulgência de responsabilizar subordinado.'
  },
  {
    id: 'q_p5',
    subjectId: 'penal',
    subject: 'Dir. Penal',
    difficulty: 'Fácil',
    statement: 'Durante abordagem legal, um indivíduo empurra e desfere um soco contra o guarda municipal para impedir sua condução em flagrante. Qual crime o indivíduo cometeu contra a Administração?',
    options: [
      'Apenas desobediência (Art. 330).',
      'Resistência (Art. 329), sem prejuízo da pena correspondente à violência.',
      'Prevaricação (Art. 319).',
      'Usurpação de função pública (Art. 328).'
    ],
    answerIndex: 1,
    lawRef: 'Art. 329, § 2º, Código Penal',
    explanation: 'Opor-se à execução de ato legal mediante violência ou ameaça a funcionário competente configura Resistência (Art. 329). E conforme § 2º, as penas são aplicáveis sem prejuízo das correspondentes à violência (ex.: lesão corporal).'
  },

  // ============ LÍNGUA PORTUGUESA (4 questões) ============
  {
    id: 'q_pt1',
    subjectId: 'port',
    subject: 'Português',
    difficulty: 'Fácil',
    statement: 'Assinale a alternativa em que o uso do acento indicativo de crase está CORRETO:',
    options: [
      'O guarda começou à patrulhar a praça cedo.',
      'O edital foi entregue à todos os candidatos.',
      'A viatura seguiu em direção à base operacional.',
      'Eles caminharam lado à lado durante o teste.'
    ],
    answerIndex: 2,
    lawRef: 'Crase (Preposição + Artigo)',
    explanation: '"Em direção a" exige preposição + "a base" admite artigo feminino = à base. Estão erradas: antes de verbo ("a patrulhar"), antes de pronome indefinido masculino ("a todos") e entre palavras repetidas ("lado a lado").'
  },
  {
    id: 'q_pt2',
    subjectId: 'port',
    subject: 'Português',
    difficulty: 'Média',
    statement: 'Quanto à concordância verbal, assinale a frase gramaticalmente CORRETA:',
    options: [
      'Haviam muitos candidatos aguardando a abertura do portão.',
      'Fazem dois anos que o último concurso foi autorizado.',
      'Deve haver mais vagas no próximo edital da GCM.',
      'Aluga-se salas comerciais próximas à sede.'
    ],
    answerIndex: 2,
    lawRef: 'Concordância Verbal — Verbo Haver',
    explanation: '"Haver" no sentido de "existir" é impessoal e transmite essa impessoalidade ao verbo auxiliar: "DEVE haver mais vagas" está perfeito! Erros nas demais: "Havia muitos", "Faz dois anos" e "Alugam-se salas".'
  },
  {
    id: 'q_pt3',
    subjectId: 'port',
    subject: 'Português',
    difficulty: 'Média',
    statement: 'Marque a alternativa em que a regência verbal obedece à norma culta da Língua Portuguesa:',
    options: [
      'Os recrutas assistiram o vídeo de instruções na sala.',
      'A corporação visa o bem-estar de toda a população.',
      'Os candidatos obedeceram ao regulamento do TAF.',
      'O cidadão preferia correr do que fazer barra.'
    ],
    answerIndex: 2,
    lawRef: 'Regência Verbal',
    explanation: '"Obedecer" é transitivo indireto (obedecer A alguém/algo). Nas demais: assistir no sentido de ver exige "a" ("ao vídeo"), visar no sentido de almejar exige "a" ("ao bem-estar") e preferir usa "a", não "do que" ("preferia correr a fazer barra").'
  },
  {
    id: 'q_pt4',
    subjectId: 'port',
    subject: 'Português',
    difficulty: 'Fácil',
    statement: 'Assinale a alternativa em que a vírgula está empregada de forma CORRETA:',
    options: [
      'A Guarda Municipal de Natal, realizou a operação no centro.',
      'Estudar todos os dias, garante uma vaga na lista de aprovados.',
      'Na manhã de segunda-feira, os candidatos iniciaram a corrida.',
      'O instrutor entregou, o cronograma de treinos aos alunos.'
    ],
    answerIndex: 2,
    lawRef: 'Pontuação — Adjunto Adverbial Deslocado',
    explanation: 'Na alternativa C, a vírgula separa adequadamente um adjunto adverbial de tempo deslocado para o início da frase ("Na manhã de segunda-feira,"). As demais separam erroneamente sujeito/verbo ou verbo/objeto direto.'
  },

  // ============ RLM / MATEMÁTICA (4 questões) ============
  {
    id: 'q_r1',
    subjectId: 'rlm',
    subject: 'RLM / Matemática',
    difficulty: 'Fácil',
    statement: 'Qual é a negação lógica correta da proposição: "Se o candidato treina barra todo dia, então ele é aprovado no TAF"?',
    options: [
      'Se o candidato não treina barra todo dia, então ele não é aprovado no TAF.',
      'O candidato treina barra todo dia e não é aprovado no TAF.',
      'O candidato não treina barra todo dia ou não é aprovado no TAF.',
      'Se o candidato é aprovado no TAF, então ele treina barra todo dia.'
    ],
    answerIndex: 1,
    lawRef: 'Negação da Condicional (MANÉ)',
    explanation: 'Regra MANÉ para negar P → Q: Mantém a 1ª (P) E Nega a 2ª (¬Q). Logo: "O candidato treina barra todo dia E não é aprovado no TAF".'
  },
  {
    id: 'q_r2',
    subjectId: 'rlm',
    subject: 'RLM / Matemática',
    difficulty: 'Média',
    statement: 'Um candidato tinha 200 questões para resolver. Resolveu 40% na segunda-feira e, na terça-feira, resolveu 25% DO QUE RESTAVA. Quantas questões ainda faltam?',
    options: [
      '70 questões.',
      '80 questões.',
      '90 questões.',
      '100 questões.'
    ],
    answerIndex: 2,
    lawRef: 'Porcentagem Sucessiva',
    explanation: 'Segunda: 40% de 200 = 80 resolvidas → restaram 120. Terça: 25% de 120 = 30 resolvidas. Faltam: 120 − 30 = 90 questões.'
  },
  {
    id: 'q_r3',
    subjectId: 'rlm',
    subject: 'RLM / Matemática',
    difficulty: 'Média',
    statement: 'De acordo com as Leis de De Morgan, a negação da proposição "Vou ler a Lei Seca E farei o simulado" é equivalente a:',
    options: [
      'Não vou ler a Lei Seca e não farei o simulado.',
      'Não vou ler a Lei Seca ou não farei o simulado.',
      'Vou ler a Lei Seca ou não farei o simulado.',
      'Se eu não ler a Lei Seca, então farei o simulado.'
    ],
    answerIndex: 1,
    lawRef: 'Leis de De Morgan',
    explanation: 'Negação de (P ∧ Q) = ¬P ∨ ¬Q. Nega-se ambas as partes e troca-se o "E" por "OU".'
  },
  {
    id: 'q_r4',
    subjectId: 'rlm',
    subject: 'RLM / Matemática',
    difficulty: 'Fácil',
    statement: 'No teste de Cooper (12 minutos), um corredor que mantém velocidade constante percorre 800 metros em 4 minutos. Mantendo exatamente esse ritmo, qual distância ele atingirá em 12 minutos?',
    options: [
      '2.000 metros.',
      '2.200 metros.',
      '2.400 metros.',
      '2.600 metros.'
    ],
    answerIndex: 2,
    lawRef: 'Regra de Três Simples / Ritmo',
    explanation: '12 minutos é o triplo de 4 minutos (12 ÷ 4 = 3). Logo, 800 m × 3 = 2.400 metros — exatamente a meta clássica do TAF!'
  }
];

export function cloneSeedQuestions() {
  return JSON.parse(JSON.stringify(SEED_QUESTIONS));
}
