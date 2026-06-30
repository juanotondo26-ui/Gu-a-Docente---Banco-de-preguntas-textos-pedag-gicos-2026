import { module7Cards } from './module7';
import { module8Cards } from './module8';
import { module9Cards } from './module9';
import { module10Cards } from './module10';
import { module11Cards } from './module11';
import { module12Cards } from './module12';
import { module13Cards } from './module13';

export interface Flashcard {
  id: number;
  question: string;
  answer: string;
}

export interface Module {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  cards: Flashcard[];
}

export const modules: Module[] = [
  {
    id: 7,
    title: "Módulo 7",
    subtitle: "Diseño, desarrollo e innovación del currículum",
    description: "Análisis técnico sobre planificación, niveles de concreción, currículum oficial, oculto, real y el oficio del alumno según Philippe Perrenoud y Gimeno Sacristán.",
    cards: module7Cards
  },
  {
    id: 8,
    title: "Módulo 8",
    subtitle: "Estilos de aprendizaje y métodos de enseñanza",
    description: "Taxonomía de Bloom, modelo de estilos de aprendizaje de David Kolb (divergente, asimilador, convergente y acomodador) y Honey-Mumford.",
    cards: module8Cards
  },
  {
    id: 9,
    title: "Módulo 9",
    subtitle: "Neuroaprendizaje y Emociones",
    description: "Funcionamiento del cerebro triuno, SARA, amígdala cerebral, el circuito de recompensa (dopamina, noradrenalina, serotonina) y la inteligencia emocional.",
    cards: module9Cards
  },
  {
    id: 10,
    title: "Módulo 10",
    subtitle: "Innovación Educativa y Transformación",
    description: "Directrices de la UNESCO, paradigmas de cambio, liderazgo facilitador, rol del docente investigador y ciclo de sistematización en la escuela.",
    cards: module10Cards
  },
  {
    id: 11,
    title: "Módulo 11",
    subtitle: "Fortalecimiento de la Educación Inclusiva",
    description: "Análisis del Reglamento nacional para el acceso, permanencia y egreso de estudiantes con discapacidad, talento extraordinario y dificultades de aprendizaje.",
    cards: module11Cards
  },
  {
    id: 12,
    title: "Módulo 12",
    subtitle: "Convivencia Escolar y Resolución de Conflictos",
    description: "Clima relacional, coeducación sentimental, mediación entre iguales, conciliación escolar, arbitraje y cultura de paz institucional.",
    cards: module12Cards
  },
  {
    id: 13,
    title: "Módulo 13",
    subtitle: "Manual de Resolución de Problemas",
    description: "Basado en las 12 habilidades transferibles de UNICEF. Pasos del método de resolución de problemas, autocompasión y fomento de la autonomía.",
    cards: module13Cards
  }
];
