CREATE TABLE `wanted_cards` (
	`card_key` text PRIMARY KEY NOT NULL,
	`card_json` text NOT NULL,
	`count` integer NOT NULL,
	`updated_at` text NOT NULL,
	`work_code` text NOT NULL,
	`work_name` text NOT NULL
);
