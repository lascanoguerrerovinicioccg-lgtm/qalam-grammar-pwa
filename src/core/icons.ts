import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudOff,
  Compass,
  Download,
  Flame,
  HelpCircle,
  Layers,
  Lightbulb,
  Map,
  MessageCircle,
  Mic,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Square,
  Sun,
  TriangleAlert,
  Upload,
  Volume2,
  X,
  type IconNode,
} from 'lucide';

function renderNode([tag, attrs]: [string, Record<string, string | number | undefined>]): string {
  const attrStr = Object.entries(attrs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}="${String(v)}"`)
    .join(' ');
  return `<${tag} ${attrStr} />`;
}

function toSvg(node: IconNode, size = 18, className = ''): string {
  const body = node.map(renderNode).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide-icon ${className}" aria-hidden="true">${body}</svg>`;
}

export const icons = {
  sparkle: (s = 18) => toSvg(Sparkles, s),
  play: (s = 18) => toSvg(Play, s),
  alert: (s = 18) => toSvg(TriangleAlert, s),
  book: (s = 18) => toSvg(BookOpen, s),
  map: (s = 18) => toSvg(Map, s),
  barChart: (s = 18) => toSvg(BarChart3, s),
  settings: (s = 18) => toSvg(Settings, s),
  help: (s = 18) => toSvg(HelpCircle, s),
  compass: (s = 18) => toSvg(Compass, s),
  flame: (s = 16) => toSvg(Flame, s),
  layers: (s = 16) => toSvg(Layers, s),
  message: (s = 16) => toSvg(MessageCircle, s),
  arrowRight: (s = 16) => toSvg(ArrowRight, s),
  chevronRight: (s = 16) => toSvg(ChevronRight, s),
  volume: (s = 16) => toSvg(Volume2, s),
  mic: (s = 16) => toSvg(Mic, s),
  stop: (s = 16) => toSvg(Square, s),
  hint: (s = 16) => toSvg(Lightbulb, s),
  moon: (s = 18) => toSvg(Moon, s),
  sun: (s = 18) => toSvg(Sun, s),
  close: (s = 18) => toSvg(X, s),
  check: (s = 16) => toSvg(Check, s),
  checkDouble: (s = 16) => toSvg(CheckCheck, s),
  checkCircle: (s = 18) => toSvg(CheckCircle2, s),
  plus: (s = 16) => toSvg(Plus, s),
  retry: (s = 16) => toSvg(RotateCcw, s),
  cloud: (s = 16) => toSvg(Cloud, s),
  cloudOff: (s = 16) => toSvg(CloudOff, s),
  download: (s = 15) => toSvg(Download, s),
  upload: (s = 15) => toSvg(Upload, s),
};
