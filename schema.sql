-- Run this once against your Neon database
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Ideas table
CREATE TABLE ideas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  embedding VECTOR(768),
  feature_tag TEXT,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Semantic index for fast similarity search
CREATE INDEX ON ideas USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);

-- Relationships between ideas
CREATE TABLE idea_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idea_a UUID REFERENCES ideas(id) ON DELETE CASCADE,
  idea_b UUID REFERENCES ideas(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL,
  similarity_score FLOAT,
  explanation TEXT,
  resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat sessions per idea
CREATE TABLE chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idea_id UUID REFERENCES ideas(id) ON DELETE CASCADE,
  title TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat messages
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Feature summary cache (10-min TTL enforced in code)
CREATE TABLE feature_summaries (
  feature_tag TEXT PRIMARY KEY,
  summary TEXT,
  generated_at TIMESTAMPTZ DEFAULT NOW()
);
