CREATE TABLE `weekly_tasks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`week_key` text NOT NULL,
	`title` text NOT NULL,
	`duration` integer DEFAULT 45 NOT NULL,
	`priority` text DEFAULT 'medium' NOT NULL,
	`created_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_weekly_tasks_week_key` ON `weekly_tasks` (`week_key`);
