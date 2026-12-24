-- Game Bench data. A person is a random id made by their browser; nothing else is known about them.

-- Play time: one row for each person and game.
CREATE TABLE IF NOT EXISTS play (
  person  TEXT NOT NULL,
  game    TEXT NOT NULL,
  seconds INTEGER NOT NULL,           -- active play time, in total
  input   TEXT,                       -- how they last played: keyboard, touch or gamepad
  first   INTEGER NOT NULL,           -- unix time of the first and the latest update
  last    INTEGER NOT NULL,
  days    INTEGER NOT NULL DEFAULT 1, -- how many days they played on
  day     INTEGER NOT NULL,           -- the day (unix time / 86400) of the latest update
  batch   TEXT,                       -- the latest update's batch, and how many of its seconds were added,
  batched INTEGER NOT NULL DEFAULT 0, -- so a batch that is sent again isn't counted twice
  PRIMARY KEY (person, game)
);

-- Votes: one row for each person and pair of games. a sorts before b.
CREATE TABLE IF NOT EXISTS vote (
  person TEXT NOT NULL,
  a      TEXT NOT NULL,
  b      TEXT NOT NULL,
  winner TEXT NOT NULL,
  at     INTEGER NOT NULL,
  PRIMARY KEY (person, a, b)
);

-- People who passed the check that a person is there (Cloudflare Turnstile): once for an id, on
-- their first visit to the rank page, or with a vote or a new code. The statistics count only
-- their play time.
CREATE TABLE IF NOT EXISTS checked (
  person TEXT PRIMARY KEY,
  at     INTEGER NOT NULL             -- unix time of the check
);

-- People who made a cloud save code. Only the code's hash is kept.
CREATE TABLE IF NOT EXISTS person (
  id   TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE
);

-- Cloud saves: one row for each person and game. data is whatever the browser sent.
CREATE TABLE IF NOT EXISTS save (
  person TEXT NOT NULL,
  game   TEXT NOT NULL,
  data   TEXT NOT NULL,
  at     INTEGER NOT NULL,            -- unix time in milliseconds, from the browser that made the save
  PRIMARY KEY (person, game)
);
