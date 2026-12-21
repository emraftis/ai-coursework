"""Custom MCP server built with FastMCP.

Exposes the contents of lorem-ipsum.md two ways:

- Resources are URIs that Claude can read from (e.g. files, APIs). Here,
  `lorem-ipsum://text` and `lorem-ipsum://text/{word_count}` let Claude
  read a word-limited excerpt of lorem-ipsum.md directly as context.
- Tools are actions Claude can call to perform operations (e.g. reading a
  file, running a command). Here, the `read` tool lets Claude explicitly
  request the same excerpt on demand, with an optional word_count argument.
"""

from pathlib import Path

from fastmcp import FastMCP

LOREM_PATH = Path(__file__).parent / "lorem-ipsum.md"
DEFAULT_WORD_COUNT = 30

mcp = FastMCP("Lorem Ipsum Server")


def _read_words(word_count: int = DEFAULT_WORD_COUNT) -> str:
    text = LOREM_PATH.read_text(encoding="utf-8")
    words = text.split()
    return " ".join(words[:word_count])


@mcp.resource("lorem-ipsum://text")
def lorem_ipsum_default() -> str:
    """Return the first 30 words of lorem-ipsum.md."""
    return _read_words(DEFAULT_WORD_COUNT)


@mcp.resource("lorem-ipsum://text/{word_count}")
def lorem_ipsum_sized(word_count: int) -> str:
    """Return the first `word_count` words of lorem-ipsum.md."""
    return _read_words(word_count)


@mcp.tool
def read(word_count: int = DEFAULT_WORD_COUNT) -> str:
    """Read lorem-ipsum.md and return exactly `word_count` words (default 30)."""
    return _read_words(word_count)


if __name__ == "__main__":
    mcp.run()
