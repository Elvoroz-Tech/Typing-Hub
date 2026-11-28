import {
  Keyboard, GraduationCap, Dumbbell, CalendarCheck, Gamepad2, Search, Sun, Moon, User, LogIn, LogOut, Menu, X,
  Sparkles, ListChecks, Medal, Gauge, Zap, Flame, Rocket, Crosshair, Gem, CalendarHeart, Crown, Award, Star,
  BarChart3, Settings, ChevronRight, ChevronDown, Hand, RotateCcw, Timer, Target, Volume2, VolumeX, Languages,
  FileText, Scale, Train, Shield, Building2, MapPin, BadgeCheck, Trophy, Info, Clock, Type, Hash, Code2, Briefcase,
  Stethoscope, PenLine, CircleAlert, CircleCheck, Swords, Heart, Pause, Play, Eye, EyeOff, Home, ArrowRight, ExternalLink,
  KeyboardMusic, Mic, Calculator, Table, BookOpen, ScrollText, ShieldCheck, Printer, QrCode, Smartphone, Grip,
  FileSpreadsheet, Accessibility, Mail,
  type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  Keyboard, GraduationCap, Dumbbell, CalendarCheck, Gamepad2, Search, Sun, Moon, User, LogIn, LogOut, Menu, X,
  Sparkles, ListChecks, Medal, Gauge, Zap, Flame, Rocket, Crosshair, Gem, CalendarHeart, Crown, Award, Star,
  BarChart3, Settings, ChevronRight, ChevronDown, Hand, RotateCcw, Timer, Target, Volume2, VolumeX, Languages,
  FileText, Scale, Train, Shield, Building2, MapPin, BadgeCheck, Trophy, Info, Clock, Type, Hash, Code2, Briefcase,
  Stethoscope, PenLine, CircleAlert, CircleCheck, Swords, Heart, Pause, Play, Eye, EyeOff, Home, ArrowRight, ExternalLink,
  KeyboardMusic, Mic, Calculator, Table, BookOpen, ScrollText, ShieldCheck, Printer, QrCode, Smartphone, Grip,
  FileSpreadsheet, Accessibility, Mail,
};

/** Name-based icon lookup for data-driven UIs (nav, achievements). Lucide only (project convention). */
export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const C = MAP[name] || Sparkles;
  return <C size={size} className={className} aria-hidden="true" />;
}
