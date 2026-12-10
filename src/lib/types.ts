export interface Exam {
  id: string;
  title: string;
  subject: string;
  date: string; // ISO string
  time: string; // HH:mm
  location?: string;
  notes?: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  subject?: string;
  dueTime?: string; // HH:mm
  notes?: string;
  completed: boolean;
  createdAt: string;
}

export interface TimerSession {
  id: string;
  subject?: string;
  topic?: string;
  duration: number; // milliseconds
  date: string; // ISO string
  createdAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  type: 'study' | 'break' | 'exam' | 'task' | 'custom';
  dateTime: string; // ISO string
  linkedExamId?: string;
  linkedTaskId?: string;
  enabled: boolean;
  createdAt: string;
}

export interface StudyFile {
  id: string;
  name: string;
  type: 'note' | 'summary' | 'flashcards' | 'exam-answer' | 'pdf' | 'image' | 'formatted';
  folderId: string;
  content: string;
  mimeType?: string;
  fileSize?: number;
  storageId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId?: string;
  createdAt: string;
}

export interface StudySession {
  id: string;
  name?: string;
  folderId?: string;
  materialName?: string;
  materialContent: string;
  taskType: 'revise' | 'flashcards' | 'exam-answer' | 'format';
  topic?: string;
  marks?: number;
  result: string;
  refinements: RefinementEntry[];
  createdAt: string;
}

export interface RefinementEntry {
  type: 'simpler' | 'shorter' | 'detailed' | 'harder' | 'custom';
  customPrompt?: string;
  result: string;
  timestamp: string;
}

export interface FlashCard {
  id: string;
  question: string;
  answer: string;
  known: boolean;
}

export interface Settings {
  displayName: string;
  timeFormat: '12h' | '24h';
  theme: 'light' | 'dark';
  notificationsEnabled: boolean;
  notificationPermission: 'default' | 'granted' | 'denied';
}
