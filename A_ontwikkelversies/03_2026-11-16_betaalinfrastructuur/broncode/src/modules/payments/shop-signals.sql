CREATE TABLE IF NOT EXISTS pay_shop_signals (
  shop text NOT NULL, digest text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(shop,digest)
);
