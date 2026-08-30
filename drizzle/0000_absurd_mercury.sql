CREATE TABLE `planner_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`duration` integer DEFAULT 45 NOT NULL,
	`priority` text DEFAULT 'medium' NOT NULL,
	`fixed_start` integer,
	`recurrence` text DEFAULT 'none' NOT NULL,
	`recurrence_days` text DEFAULT '[]' NOT NULL,
	`favorite` integer DEFAULT false NOT NULL,
	`use_count` integer DEFAULT 1 NOT NULL,
	`last_used_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `planner_items_title_unique` ON `planner_items` (`title`);--> statement-breakpoint
CREATE TABLE `planner_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`day_start` integer DEFAULT 510 NOT NULL,
	`day_end` integer DEFAULT 1290 NOT NULL
);
