CREATE TABLE `calendarEntry` (
	`day` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `timeLog` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`start` text NOT NULL,
	`end` text,
	`pause` integer DEFAULT 0 NOT NULL,
	`countsAsWork` integer DEFAULT 0 NOT NULL,
	`day` text NOT NULL,
	FOREIGN KEY (`day`) REFERENCES `calendarEntry`(`day`) ON UPDATE no action ON DELETE cascade
);
