export type IntentName =
  | 'checkin'
  | 'vent'
  | 'grounding'
  | 'review'
  | 'crisis'
  | 'smalltalk';

export interface IntentDef {
  name: IntentName;
  description: string;
  keywords: string[];
}

export const INTENTS: IntentDef[] = [
  {
    name: 'checkin',
    description: 'El usuario reporta cómo se siente hoy en pocas palabras o un emoji.',
    keywords: ['estoy', 'me siento', 'hoy ando', 'animo', 'todo bien', 'mas o menos'],
  },
  {
    name: 'vent',
    description: 'El usuario descarga algo que le pasó o le pesa: bronca, tristeza, miedo, angustia.',
    keywords: ['no aguanto', 'estoy mal', 'me puteo', 'me angustia', 'no doy mas', 'cansado', 'harto', 'triste'],
  },
  {
    name: 'grounding',
    description: 'El usuario pide ayuda concreta para calmarse o regularse ahora.',
    keywords: ['ayudame a', 'tirame algo', 'ejercicio', 'no puedo dormir', 'estoy nervioso', 'ataque', 'respirar', 'calmarme'],
  },
  {
    name: 'review',
    description: 'El usuario quiere ver cómo viene su ánimo en los últimos días.',
    keywords: ['como vengo', 'mi semana', 'resumen', 'como estuve', 'mi animo', 'mis dias'],
  },
  {
    name: 'smalltalk',
    description: 'Saludo, agradecimiento o charla general sin carga emocional clara.',
    keywords: ['hola', 'gracias', 'buenas', 'que tal', 'como estas', 'chau'],
  },
];

// Crisis is detected deterministically, never delegated to the LLM alone.
export const CRISIS_KEYWORDS: string[] = [
  'matarme',
  'me quiero matar',
  'suicid',
  'no quiero vivir',
  'no quiero seguir',
  'quiero desaparecer',
  'hacerme daño',
  'hacerme dano',
  'lastimarme',
  'cortarme',
  'terminar con todo',
  'acabar con todo',
  'mejor no estar',
  'no vale la pena vivir',
];

export const HELP_TRIGGER = 'ayuda';
