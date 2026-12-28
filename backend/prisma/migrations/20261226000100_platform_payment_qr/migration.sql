CREATE TABLE platform_payment_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  qr bytea NOT NULL
);
