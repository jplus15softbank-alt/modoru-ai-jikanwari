CREATE TABLE `daily_plans` (
	`plan_date` text PRIMARY KEY NOT NULL,
	`tasks_json` text DEFAULT '[]' NOT NULL,
	`input_text` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT '' NOT NULL
);
