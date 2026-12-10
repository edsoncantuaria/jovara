import type { Lang, Localized } from '../domain/languages';

/** Dados de demonstração do Ateliê Horizonte (negócio fictício). Nada aqui é de uma pessoa ou empresa real. */
const t = (en: string, pt: string, es: string): Localized => ({ en, pt, es });

export const DEMO_SERVICES = [
  {
    key: 'wheel',
    minutes: 120,
    priceCents: 18_000,
    capacity: 4,
    staff: 'rafa',
    perClass: false,
    name: t('Wheel-throwing trial class', 'Aula experimental de torno', 'Clase de prueba de torno'),
  },
  {
    key: 'hand',
    minutes: 90,
    priceCents: 14_000,
    capacity: 6,
    staff: 'lucia',
    perClass: false,
    name: t('Hand-building session', 'Modelagem livre', 'Modelado libre'),
  },
  {
    key: 'paint',
    minutes: 60,
    priceCents: 9_000,
    capacity: 8,
    staff: 'lucia',
    perClass: false,
    name: t('Pottery painting', 'Pintura de peça', 'Pintura de piezas'),
  },
  {
    key: 'private',
    minutes: 120,
    priceCents: 32_000,
    capacity: 2,
    staff: 'lucia',
    perClass: true,
    name: t('Private class', 'Aula particular', 'Clase particular'),
  },
] as const;

export const DEMO_ANSWERS = [
  {
    key: 'price',
    topic: 'price',
    q: t('How much are the classes?', 'Quanto custam as aulas?', '¿Cuánto cuestan las clases?'),
    a: t('Per person: {prices}.', 'Por pessoa: {prices}.', 'Por persona: {prices}.'),
  },
  {
    key: 'hours',
    topic: 'hours',
    q: t(
      'What are your opening hours?',
      'Qual o horário de funcionamento?',
      '¿Cuál es el horario?',
    ),
    a: t(
      'Tuesday to Sunday, 9:00 to 18:00. Closed on Mondays.',
      'De terça a domingo, das 9h às 18h. Segunda é fechado.',
      'De martes a domingo, de 9:00 a 18:00. Los lunes cerramos.',
    ),
  },
  {
    key: 'location',
    topic: 'location',
    q: t('Where is the studio?', 'Onde fica o ateliê?', '¿Dónde está el taller?'),
    a: t(
      'In the historic centre of Paraty. We send the exact pin after booking.',
      'No Centro Histórico de Paraty. Mandamos a localização exata depois do agendamento.',
      'En el centro histórico de Paraty. Enviamos la ubicación exacta tras la reserva.',
    ),
  },
  {
    key: 'children',
    topic: 'children',
    q: t('Can children join?', 'Criança pode participar?', '¿Pueden venir niños?'),
    a: t(
      'Yes, from age 8, together with an adult.',
      'Sim, a partir de 8 anos, junto com um adulto.',
      'Sí, a partir de 8 años, acompañados de un adulto.',
    ),
  },
  {
    key: 'pickup',
    topic: 'pickup',
    q: t('When can I pick up my piece?', 'Quando retiro a minha peça?', '¿Cuándo recojo mi pieza?'),
    a: t(
      'Pieces are fired and ready in about 15 days.',
      'A queima leva cerca de 15 dias para a peça ficar pronta.',
      'Las piezas están listas en unos 15 días, después de la cocción.',
    ),
  },
  {
    key: 'language',
    topic: 'language',
    q: t(
      'Do you teach in English or Spanish?',
      'As aulas são em inglês ou espanhol?',
      '¿Las clases son en español o en inglés?',
    ),
    a: t(
      'Classes are in Portuguese with support in English and Spanish.',
      'As aulas são em português, com apoio em inglês e espanhol.',
      'Las clases son en portugués, con apoyo en inglés y español.',
    ),
  },
  {
    key: 'payment',
    topic: 'payment',
    q: t('How can I pay?', 'Como posso pagar?', '¿Cómo puedo pagar?'),
    a: t(
      'Pix, card or cash at the studio.',
      'Pix, cartão ou dinheiro no ateliê.',
      'Pix, tarjeta o efectivo en el taller.',
    ),
  },
  {
    key: 'voucher',
    topic: 'voucher',
    q: t('Do you sell gift vouchers?', 'Vocês vendem vale-presente?', ''),
    a: t(
      'Yes, for any class, valid for 6 months.',
      'Sim, para qualquer aula, com validade de 6 meses.',
      '',
    ),
  },
] as const;

export const DEMO_CUSTOMERS: Record<string, { name: string; lang: Lang; phone: string }> = {
  camila: { name: 'Camila Ríos Ortega', lang: 'es', phone: '5491155550142' },
  alexandra: { name: 'Alexandra Whitmore-Jensen', lang: 'en', phone: '14155550134' },
  maria: { name: 'María Fernanda Gutiérrez Castillo', lang: 'es', phone: '573005550187' },
  joao: { name: 'João Pedro Nascimento', lang: 'pt', phone: '552490000117' },
  tom: { name: 'Tom Becker', lang: 'en', phone: '493055500198' },
  beatriz: { name: 'Beatriz Lemos', lang: 'pt', phone: '552490000122' },
  sofia: { name: 'Sofía Méndez', lang: 'es', phone: '525555550163' },
  hannah: { name: 'Hannah Okafor', lang: 'en', phone: '442079460551' },
  rodrigo: { name: "Rodrigo Sant'Anna", lang: 'pt', phone: '552190000145' },
  priya: { name: 'Priya Raman', lang: 'en', phone: '6585550129' },
  diego: { name: 'Diego Fuentes', lang: 'es', phone: '56955550171' },
};

/** [chave, dia da aula (1–19 do mês de referência), início, serviço, cliente, pessoas, origem, dia em que foi marcado] */
export const DEMO_BOOKINGS: Array<
  [string, number, string, string, string, number, 'alba' | 'counter', number]
> = [
  ['b01', 1, '10:00', 'wheel', 'hannah', 2, 'alba', 1],
  ['b02', 1, '14:00', 'paint', 'beatriz', 1, 'counter', 1],
  ['b03', 2, '09:30', 'hand', 'tom', 2, 'alba', 1],
  ['b04', 3, '15:00', 'private', 'alexandra', 2, 'alba', 2],
  ['b05', 4, '10:00', 'wheel', 'diego', 2, 'alba', 3],
  ['b06', 4, '14:00', 'paint', 'sofia', 3, 'counter', 3],
  ['b07', 5, '09:00', 'wheel', 'priya', 1, 'alba', 4],
  ['b08', 5, '11:30', 'hand', 'joao', 2, 'counter', 4],
  ['b09', 5, '14:00', 'wheel', 'maria', 4, 'alba', 3],
  ['b10', 6, '10:00', 'paint', 'hannah', 2, 'alba', 5],
  ['b11', 8, '09:00', 'private', 'rodrigo', 1, 'counter', 6],
  ['b12', 8, '14:00', 'wheel', 'sofia', 2, 'alba', 7],
  ['b13', 9, '10:30', 'hand', 'beatriz', 3, 'counter', 8],
  ['b14', 10, '09:00', 'wheel', 'priya', 2, 'alba', 9],
  ['b15', 10, '11:30', 'paint', 'tom', 2, 'alba', 9],
  ['b16', 10, '15:00', 'hand', 'diego', 2, 'counter', 10],
  ['b17', 11, '09:00', 'wheel', 'joao', 1, 'alba', 9],
  ['b18', 12, '10:00', 'private', 'alexandra', 2, 'alba', 9],
  ['b19', 12, '14:00', 'wheel', 'maria', 3, 'alba', 9],
];

export type DemoStatus = 'alba' | 'waiting' | 'mine' | 'resolved';
export interface DemoMessage {
  from: 'customer' | 'alba' | 'team';
  at: string;
  text: Localized;
  source?: 'faq' | 'schedule' | 'handoff';
  offer?: { dayOffset: number; service: string; hours: string[]; people: number };
}
export interface DemoConversation {
  customer: string;
  day: number;
  status: DemoStatus;
  reason?: 'price' | 'refund' | 'no-answer';
  unread?: number;
  messages: DemoMessage[];
}

const m = (
  from: DemoMessage['from'],
  at: string,
  text: Localized,
  extra: Partial<DemoMessage> = {},
): DemoMessage => ({ from, at, text, ...extra });

export const DEMO_CONVERSATIONS: DemoConversation[] = [
  {
    customer: 'camila',
    day: 10,
    status: 'alba',
    messages: [
      m(
        'customer',
        '14:08',
        t(
          'Hi! I will be in Paraty tomorrow. Is there a wheel class for two people?',
          'Oi! Estarei em Paraty amanhã. Tem aula de torno para duas pessoas?',
          '¡Hola! Estaré en Paraty mañana. ¿Hay clase de torno para dos personas?',
        ),
      ),
      m(
        'alba',
        '14:08',
        t(
          'Hi Camila! Yes. The wheel trial class takes 2 hours and costs R$ 180 per person. Tomorrow, Friday the 11th, I have these times:',
          'Oi, Camila! Sim. A aula experimental de torno dura 2 horas e custa R$ 180 por pessoa. Amanhã, sexta 11, tenho estes horários:',
          '¡Hola, Camila! Sí. La clase de prueba de torno dura 2 horas y cuesta R$ 180 por persona. Mañana, viernes 11, tengo estos horarios:',
        ),
        {
          source: 'schedule',
          offer: { dayOffset: 1, service: 'wheel', hours: ['14:00', '16:00'], people: 2 },
        },
      ),
      m(
        'customer',
        '14:12',
        t(
          'Great. Let me check with my partner.',
          'Ótimo. Vou confirmar com meu par.',
          'Genial. Déjame confirmarlo con mi pareja.',
        ),
      ),
    ],
  },
  {
    customer: 'alexandra',
    day: 10,
    status: 'waiting',
    reason: 'price',
    unread: 2,
    messages: [
      m(
        'customer',
        '13:38',
        t(
          'We are six friends. Could you give us a group price for a private class on the 13th?',
          'Somos seis amigos. Vocês fazem preço de grupo para uma aula particular no dia 13?',
          'Somos seis amigos. ¿Hay precio de grupo para una clase particular el día 13?',
        ),
      ),
      m(
        'alba',
        '13:38',
        t(
          'I do not have an approved price for groups, so I will not guess one. I am passing this to Lúcia, who will answer you here.',
          'Não tenho preço aprovado para grupos, então não vou chutar um. Estou passando para a Lúcia, que responde por aqui.',
          'No tengo un precio aprobado para grupos, así que no voy a inventarlo. Se lo paso a Lúcia, que le responderá por aquí.',
        ),
        { source: 'handoff' },
      ),
      m(
        'customer',
        '13:40',
        t('Perfect, thank you!', 'Perfeito, obrigada!', '¡Perfecto, gracias!'),
      ),
    ],
  },
  {
    customer: 'maria',
    day: 10,
    status: 'waiting',
    reason: 'refund',
    unread: 2,
    messages: [
      m(
        'customer',
        '11:02',
        t(
          'Good morning. We cannot come on Saturday. Will you refund the booking?',
          'Bom dia. Não vamos conseguir ir no sábado. Vocês devolvem o dinheiro da reserva?',
          'Buenos días. No podremos ir el sábado. ¿Me devuelven el dinero de la reserva?',
        ),
      ),
      m(
        'alba',
        '11:02',
        t(
          'Refunds are decided by the team. I have told Lúcia and she will answer you right here.',
          'Reembolso quem decide é a equipe. Já avisei a Lúcia, que responde por aqui mesmo.',
          'Los reembolsos los decide el equipo. Ya le avisé a Lúcia y le responderá aquí mismo.',
        ),
        { source: 'handoff' },
      ),
      m(
        'customer',
        '11:05',
        t('All right, I will wait.', 'Combinado, aguardo.', 'De acuerdo, espero.'),
      ),
    ],
  },
  {
    customer: 'joao',
    day: 10,
    status: 'mine',
    reason: 'no-answer',
    messages: [
      m(
        'customer',
        '09:46',
        t(
          'Good morning! Can I bring some pieces of mine to be fired in your kiln?',
          'Bom dia! Posso levar umas peças minhas para queimar no forno de vocês?',
          '¡Buenos días! ¿Puedo llevar piezas mías para hornearlas?',
        ),
      ),
      m(
        'alba',
        '09:46',
        t(
          'I do not know this one. I am calling Lúcia.',
          'Essa eu não sei responder. Estou chamando a Lúcia.',
          'Eso no lo sé. Estoy llamando a Lúcia.',
        ),
        { source: 'handoff' },
      ),
      m(
        'team',
        '09:48',
        t(
          'Hi João! Lúcia here. How many pieces and which clay?',
          'Oi, João! Aqui é a Lúcia. Quantas peças são e de qual argila?',
          '¡Hola, João! Soy Lúcia. ¿Cuántas piezas son y de qué arcilla?',
        ),
      ),
    ],
  },
];

/** [dia, hora, cliente, assunto]: assunto é uma resposta aprovada ou uma lacuna. */
export const DEMO_SUMMARIES: Array<[number, string, string, string]> = [
  [1, '10:12', 'beatriz', 'hours'],
  [1, '19:40', 'priya', 'location'],
  [2, '08:15', 'rodrigo', 'price'],
  [2, '21:03', 'sofia', 'children'],
  [3, '11:25', 'hannah', 'pickup'],
  [3, '17:50', 'joao', 'payment'],
  [4, '07:58', 'camila', 'language'],
  [4, '13:31', 'tom', 'price'],
  [5, '09:05', 'diego', 'location'],
  [5, '12:44', 'alexandra', 'children'],
  [5, '22:10', 'beatriz', 'pickup'],
  [6, '10:20', 'priya', 'payment'],
  [6, '16:02', 'maria', 'hours'],
  [7, '09:30', 'rodrigo', 'hours'],
  [7, '14:55', 'hannah', 'price'],
  [8, '12:18', 'tom', 'shipping'],
  [8, '18:22', 'sofia', 'parking'],
  [9, '08:40', 'diego', 'pickup'],
  [9, '15:06', 'priya', 'language'],
  [10, '10:05', 'hannah', 'location'],
];

export const DEMO_GAPS: Record<string, { question: Localized; team?: Localized }> = {
  shipping: {
    question: t(
      'Do you ship finished pieces abroad?',
      'Vocês enviam as peças para outro país?',
      '¿Envían las piezas al extranjero?',
    ),
    team: t(
      'Lúcia here: for now we only hand pieces over in Paraty.',
      'Aqui é a Lúcia: por enquanto entregamos as peças só em Paraty.',
      'Soy Lúcia: por ahora solo entregamos las piezas en Paraty.',
    ),
  },
  parking: {
    question: t(
      'Is there parking nearby?',
      'Tem estacionamento perto?',
      '¿Hay aparcamiento cerca?',
    ),
    team: t(
      'Lúcia here: use the lot at the entrance of the historic centre.',
      'Aqui é a Lúcia: use o estacionamento na entrada do Centro Histórico.',
      'Soy Lúcia: use el aparcamiento a la entrada del centro histórico.',
    ),
  },
};

export const THANKS: Localized = t(
  'Thanks, that helps!',
  'Obrigado, ajudou!',
  '¡Gracias, me sirve!',
);
export const DONT_KNOW: Localized = t(
  'I do not know this one yet. I am calling Lúcia.',
  'Essa eu ainda não sei. Estou chamando a Lúcia.',
  'Eso todavía no lo sé. Estoy llamando a Lúcia.',
);
