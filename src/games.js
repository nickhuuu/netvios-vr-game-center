"use strict";

function searchGames(games, query) {
  const needle = String(query || "").trim().toLocaleLowerCase();
  if (!needle) return games;
  return games.filter((game) => [game.name, game.genre, ...game.tags]
    .some((value) => value.toLocaleLowerCase().includes(needle)));
}

module.exports = { searchGames };
