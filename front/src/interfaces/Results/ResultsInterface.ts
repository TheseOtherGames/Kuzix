import type { QuestionDraft, Run, RunAnswer, RunPlayer } from '@/interfaces/Quiz/QuizInterface';

export interface StatTile {
	key: string;
	icon: string;
	color: string;
	label: string;
	info: string;
	value: string;
	unit?: string;
	ratio?: number | null;
}

// given = answered a question with no right answer (forms).
export type AnswerMark = 'none' | 'good' | 'bad' | 'given';

export interface PlayerRow {
	player: RunPlayer;
	run: Run;
	rank: number | null;
	correct: number;
	// Questions with a right answer this player was asked.
	graded: number;
	accuracy: string;
	avgTime: string;
	strip: AnswerMark[];
}

export interface SessionSummary {
	run: Run;
	best: RunPlayer | null;
	avg: number;
}

export interface QuestionStat {
	question: QuestionDraft;
	index: number;
	// The answers given to it (its type's stats component reads them).
	given: RunAnswer[];
	accuracy: string;
	avgTime: string;
	skipped: number;
	avgPoints: number;
}
