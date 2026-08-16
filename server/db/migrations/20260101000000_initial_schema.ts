import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.raw('create extension if not exists "pgcrypto"');

  await knex.schema.createTable("users", (table) => {
    table.text("uid").primary();
    table.text("email").notNullable().unique();
    table.text("display_name");
    table.text("phone");
    table.text("city");
    table.timestamps(true, true);
  });

  await knex.schema.createTable("borrow_requests", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.text("book_id").notNullable().index();
    table.text("book_title").notNullable();
    table.text("owner_uid").notNullable().references("uid").inTable("users").onDelete("CASCADE");
    table.text("borrower_uid").notNullable().references("uid").inTable("users").onDelete("CASCADE");
    table.text("status").notNullable().defaultTo("requested");
    table.integer("rent_amount").notNullable();
    table.integer("deposit_amount").notNullable();
    table.date("start_date");
    table.date("due_date");
    table.timestamp("returned_at", { useTz: true });
    table.timestamps(true, true);

    table.index(["borrower_uid", "status"]);
    table.index(["owner_uid", "status"]);
  });

  await knex.raw(`
    alter table borrow_requests
      add constraint borrow_requests_status_check
      check (status in ('requested','approved','active','returned','declined','cancelled'))
  `);

  await knex.raw(`
    alter table borrow_requests
      add constraint borrow_requests_distinct_parties
      check (owner_uid <> borrower_uid)
  `);

  await knex.raw(`
    alter table borrow_requests
      add constraint borrow_requests_amounts_non_negative
      check (rent_amount >= 0 and deposit_amount >= 0)
  `);

  await knex.raw(`
    create unique index borrow_requests_one_open_per_book
      on borrow_requests (book_id)
      where status in ('requested','approved','active')
  `);

  await knex.schema.createTable("payments", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("borrow_request_id")
      .notNullable()
      .references("id")
      .inTable("borrow_requests")
      .onDelete("CASCADE");
    table.text("provider").notNullable().defaultTo("razorpay");
    table.text("provider_order_id").notNullable().unique();
    table.text("provider_payment_id");
    table.integer("amount").notNullable();
    table.text("currency").notNullable().defaultTo("INR");
    table.text("status").notNullable().defaultTo("created");
    table.jsonb("raw_event");
    table.timestamps(true, true);

    table.index(["borrow_request_id", "status"]);
  });

  await knex.raw(`
    alter table payments
      add constraint payments_status_check
      check (status in ('created','paid','failed','refunded'))
  `);

  await knex.schema.createTable("ledger_entries", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("payment_id").references("id").inTable("payments").onDelete("SET NULL");
    table
      .uuid("borrow_request_id")
      .notNullable()
      .references("id")
      .inTable("borrow_requests")
      .onDelete("CASCADE");
    table.text("uid").notNullable().references("uid").inTable("users").onDelete("CASCADE");
    table.text("direction").notNullable();
    table.integer("amount").notNullable();
    table.text("reason").notNullable();
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());

    table.index(["uid", "created_at"]);
  });

  await knex.raw(`
    alter table ledger_entries
      add constraint ledger_entries_direction_check
      check (direction in ('debit','credit'))
  `);

  await knex.raw(`
    alter table ledger_entries
      add constraint ledger_entries_amount_positive
      check (amount > 0)
  `);

  await knex.raw(`
    alter table ledger_entries
      add constraint ledger_entries_reason_check
      check (reason in ('rent','deposit','deposit_refund','late_fee'))
  `);

  await knex.schema.createTable("webhook_events", (table) => {
    table.text("event_id").primary();
    table.text("provider").notNullable().defaultTo("razorpay");
    table.timestamp("received_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("webhook_events");
  await knex.schema.dropTableIfExists("ledger_entries");
  await knex.schema.dropTableIfExists("payments");
  await knex.schema.dropTableIfExists("borrow_requests");
  await knex.schema.dropTableIfExists("users");
}
