// Generated from kit/patterns.yaml by scripts/kit.ts — do not edit by hand.
// Run `npm run kit` to regenerate after changing kit/patterns.yaml.

import type { KitDoc } from './format.ts';

/** The standard pattern kit from `kit/patterns.yaml`, as parsed data. */
export const standardKit: KitDoc = {
  "format": 4,
  "kit": {
    "id": "core-kit",
    "version": "0.1.0"
  },
  "patterns": {
    "pool": {
      "doc": "A resource pool, such as hit points. Emits the current value, its derived maximum, and lose/gain signals that keep it between 0 and the maximum. `<name>.empty` fires when a loss takes it to 0.",
      "params": {
        "kind": {
          "doc": "The kind that carries the pool."
        },
        "name": {
          "doc": "The pool's field name."
        },
        "max": {
          "doc": "Expression over `self` for the maximum."
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "${name}": {
                "type": "int",
                "init": "self.${name}Max"
              }
            },
            "derived": {
              "${name}Max": {
                "type": "int",
                "value": "${max}"
              }
            },
            "checks": [
              {
                "that": "self.${name} >= 0 && self.${name} <= self.${name}Max",
                "message": "${name} must be between 0 and its maximum"
              }
            ]
          }
        },
        "signals": {
          "${name}.lose": {
            "params": {
              "target": "${kind}",
              "amount": "int"
            }
          },
          "${name}.gain": {
            "params": {
              "target": "${kind}",
              "amount": "int"
            }
          },
          "${name}.empty": {
            "params": {
              "target": "${kind}"
            }
          }
        },
        "reactions": [
          {
            "on": "${name}.lose",
            "do": [
              {
                "set": {
                  "target.${name}": "max(0, target.${name} - max(0, amount))"
                }
              },
              {
                "if": "target.${name} == 0",
                "then": [
                  {
                    "emit": "${name}.empty",
                    "with": {
                      "target": "target"
                    }
                  }
                ]
              }
            ]
          },
          {
            "on": "${name}.gain",
            "do": [
              {
                "set": {
                  "target.${name}": "min(target.${name}Max, target.${name} + max(0, amount))"
                }
              }
            ]
          }
        ]
      }
    },
    "budget": {
      "doc": "A per-turn budget, such as movement or an action. Emits the amount left and refills it whenever the given signal fires for the entity.",
      "params": {
        "kind": {
          "doc": "The kind that carries the budget."
        },
        "name": {
          "doc": "The budget's field name."
        },
        "amount": {
          "doc": "Expression over `self` for a full budget."
        },
        "signal": {
          "doc": "The signal that refills it."
        },
        "who": {
          "doc": "The signal param that names the entity."
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "${name}": {
                "type": "int",
                "default": 0
              }
            },
            "derived": {
              "${name}Max": {
                "type": "int",
                "value": "${amount}"
              }
            }
          }
        },
        "reactions": [
          {
            "on": "${signal}",
            "do": [
              {
                "set": {
                  "${who}.${name}": "${who}.${name}Max"
                }
              }
            ]
          }
        ]
      }
    },
    "check": {
      "doc": "A die test: one die plus a bonus, rolled twice keeping the higher or lower when `mode` is positive or negative. Emits a procedure returning the natural roll and the total; the caller compares it to a target.",
      "params": {
        "name": {
          "doc": "The procedure's name."
        },
        "sides": {
          "doc": "The die's sides.",
          "default": 20
        }
      },
      "emits": {
        "procedures": {
          "${name}": {
            "params": {
              "bonus": "int",
              "mode": "int"
            },
            "returns": {
              "natural": "int",
              "total": "int"
            },
            "do": [
              {
                "roll": {
                  "as": "natural",
                  "d": "${sides}"
                }
              },
              {
                "if": "mode != 0",
                "then": [
                  {
                    "roll": {
                      "as": "second",
                      "d": "${sides}"
                    }
                  },
                  {
                    "let": {
                      "natural": "mode > 0 ? max(natural, second) : min(natural, second)"
                    }
                  }
                ]
              },
              {
                "let": {
                  "total": "natural + bonus"
                }
              }
            ]
          }
        }
      }
    },
    "duration": {
      "doc": "A timed marker on an entity, such as a condition that lasts until its source's next turn. Emits the marker kind, the relation that attaches it, and a reaction that removes it when the signal fires for its source.",
      "params": {
        "name": {
          "doc": "The marker kind."
        },
        "target": {
          "doc": "The kind a marker attaches to."
        },
        "owner": {
          "doc": "The kind of a marker's source."
        },
        "inverse": {
          "doc": "Name under which a target reads its markers."
        },
        "signal": {
          "doc": "The signal that ends the marker."
        },
        "who": {
          "doc": "The signal param compared to the marker's source."
        }
      },
      "emits": {
        "kinds": {
          "${name}": {
            "fields": {
              "source": "${owner}"
            }
          }
        },
        "relations": {
          "${name}On": {
            "from": "${name}",
            "to": "${target}",
            "inverse": "${inverse}"
          }
        },
        "reactions": [
          {
            "on": "${signal}",
            "do": [
              {
                "each": "expired",
                "in": "all.${name}.filter(m, m.source == ${who})",
                "do": [
                  {
                    "destroy": "expired"
                  }
                ]
              }
            ]
          }
        ]
      }
    },
    "slots": {
      "doc": "A relation with limited capacity, such as hands that wield or sockets that hold parts. Emits the relation and a check on the holder.",
      "params": {
        "relation": {
          "doc": "The relation's name."
        },
        "holder": {
          "doc": "The kind that has the slots."
        },
        "item": {
          "doc": "The kind that fills them."
        },
        "inverse": {
          "doc": "Name under which an item reads its holders."
        },
        "capacity": {
          "doc": "Expression over `self` for how many fit."
        }
      },
      "emits": {
        "relations": {
          "${relation}": {
            "from": "${holder}",
            "to": "${item}",
            "inverse": "${inverse}"
          }
        },
        "kinds": {
          "${holder}": {
            "checks": [
              {
                "that": "self.${relation}.size() <= ${capacity}",
                "message": "${relation} holds at most ${capacity}"
              }
            ]
          }
        }
      }
    },
    "stacking": {
      "doc": "How several modifiers to one value combine: summed, or only the highest or lowest counted. Emits a derived value.",
      "params": {
        "kind": {
          "doc": "The kind that carries the value."
        },
        "name": {
          "doc": "The derived value's name."
        },
        "base": {
          "doc": "Expression over `self` for the unmodified value."
        },
        "source": {
          "doc": "Expression over `self` for the list of modifiers."
        },
        "rule": {
          "doc": "sum, max, or min.",
          "default": "sum"
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "derived": {
              "${name}": {
                "type": "int",
                "value": "(${base}) + ((${source}).size() > 0 ? (${source}).${rule}() : 0)"
              }
            }
          }
        }
      }
    },
    "witness": {
      "doc": "A bounded record of the actions an agent was told of. Emits a report, a private count on the witness, and a procedure that tells one witness of one action. The ruleset says who witnesses what, and calls it for each.",
      "params": {
        "kind": {
          "doc": "The agent kind that is told."
        },
        "report": {
          "doc": "The report's name."
        },
        "intent": {
          "doc": "The enum of the intents that can be told."
        },
        "slots": {
          "doc": "How many actions an agent recalls.",
          "default": 32
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "${report}Count": {
                "type": "int",
                "default": 0
              }
            }
          }
        },
        "reports": {
          "${report}": {
            "fields": {
              "who": "string",
              "did": "${intent}",
              "at": "int"
            }
          }
        },
        "procedures": {
          "${report}To": {
            "params": {
              "to": "${kind}",
              "who": "string",
              "did": "${intent}",
              "at": "int"
            },
            "do": [
              {
                "set": {
                  "to.${report}Count": "to.${report}Count + 1"
                }
              },
              {
                "observe": {
                  "to": "to",
                  "report": "${report}",
                  "key": "string(to.${report}Count % ${slots})",
                  "with": {
                    "who": "who",
                    "did": "did",
                    "at": "at"
                  }
                }
              }
            ]
          },
          "${report}ToOthers": {
            "doc": "Tells every other of the kind what one did, as at a table where all see it. Each knows the actor by id.",
            "params": {
              "by": "${kind}",
              "did": "${intent}",
              "at": "int"
            },
            "do": [
              {
                "each": "watcher",
                "in": "all.${kind}.filter(p, p.id != by.id)",
                "do": [
                  {
                    "call": "${report}To",
                    "with": {
                      "to": "watcher",
                      "who": "by.id",
                      "did": "did",
                      "at": "at"
                    }
                  }
                ]
              }
            ]
          }
        }
      }
    },
    "contacts": {
      "doc": "What each agent is told of the others it knows of. One is told of another when it comes to know of it, and again when what shows of it has changed, and of nothing twice. When it no longer knows of it the report is withdrawn, and the memory too where `gone` says so. The relation holds whom it knows of now, itself perhaps included, which what it recalls cannot say. Emits the procedure `<report>To`, which tells one agent (`who`) of everyone. The ruleset declares the report, whose subject is the kind, and the relation, and says when an agent is told.",
      "params": {
        "kind": {
          "doc": "The agent kind that is told of its own kind."
        },
        "report": {
          "doc": "The report's name. Its key is the id of the one it tells of."
        },
        "relation": {
          "doc": "The relation from an agent to those it knows of now."
        },
        "facts": {
          "doc": "Expressions over `who` and `c`, the one it may know of, worked out once and in order for the other params to name. Each is worked out for one it doesn't know of as well.",
          "default": {}
        },
        "knows": {
          "doc": "Expression for whether `who` knows of `c` now."
        },
        "shows": {
          "doc": "An expression for each of the report's fields."
        },
        "same": {
          "doc": "Expression for whether `r`, what `who` recalls of `c`, still says all that `shows` does. It names every field: a change in one it leaves out is not told."
        },
        "gone": {
          "doc": "Expression for whether what `who` recalls of `c`, `r`, is forgotten when it no longer knows of it.",
          "default": "true"
        }
      },
      "emits": {
        "procedures": {
          "${report}To": {
            "doc": "Tells one of the kind of each it knows of, if that is new or has changed, and takes back each it doesn't.",
            "params": {
              "who": "${kind}"
            },
            "do": [
              {
                "each": "c",
                "in": "all.${kind}",
                "do": [
                  {
                    "let": "${facts}" as never
                  },
                  {
                    "if": "${knows}",
                    "then": [
                      {
                        "if": "!who.${relation}.exists(s, s.id == c.id) || !recallOf(who).${report}.exists(r, r.key == c.id && (${same}))",
                        "then": [
                          {
                            "observe": {
                              "to": "who",
                              "report": "${report}",
                              "key": "c.id",
                              "subject": "c",
                              "with": "${shows}" as never
                            }
                          },
                          {
                            "link": {
                              "rel": "${relation}",
                              "from": "who",
                              "to": "c"
                            }
                          }
                        ]
                      }
                    ],
                    "else": [
                      {
                        "withdraw": {
                          "to": "who",
                          "report": "${report}",
                          "key": "c.id"
                        }
                      },
                      {
                        "unlink": {
                          "rel": "${relation}",
                          "from": "who",
                          "to": "c"
                        }
                      },
                      {
                        "if": "recallOf(who).${report}.exists(r, r.key == c.id && (${gone}))",
                        "then": [
                          {
                            "forget": {
                              "to": "who",
                              "report": "${report}",
                              "key": "c.id"
                            }
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
          }
        }
      }
    },
    "deck": {
      "doc": "A deck of numbered cards with no order to hide: a card is drawn at random from what is left, when it is dealt. Emits the global that holds the cards not yet dealt, which is never visible, a procedure that makes the deck full again and one that draws. A card is one number, so `draw` takes every copy of it: a deck holds each card once. Every ruleset on the kit numbers the 52 cards 0 to 51, with rank `c / 4 + 2` (the ace is 14) and suit `c % 4` (clubs, diamonds, hearts, spades). `game.<name>.size()` is the count left.",
      "params": {
        "name": {
          "doc": "The global's name.",
          "default": "deck"
        },
        "cards": {
          "doc": "Expression for the full deck.",
          "default": "range(52)"
        },
        "fill": {
          "doc": "The name of the procedure that makes the deck full again.",
          "default": "shuffle"
        },
        "draw": {
          "doc": "The name of the procedure that draws one card.",
          "default": "draw"
        }
      },
      "emits": {
        "globals": {
          "${name}": {
            "type": "list<int>",
            "default": [],
            "visible": false,
            "doc": "The cards not yet dealt. It is never reported: it would give away the cards dealt."
          }
        },
        "procedures": {
          "${fill}": {
            "do": [
              {
                "set": {
                  "game.${name}": "${cards}"
                }
              }
            ]
          },
          "${draw}": {
            "doc": "Takes one card at random from the cards not yet dealt.",
            "returns": {
              "card": "int"
            },
            "do": [
              {
                "roll": {
                  "as": "pick",
                  "d": "game.${name}.size()"
                }
              },
              {
                "let": {
                  "card": "game.${name}[pick - 1]"
                }
              },
              {
                "set": {
                  "game.${name}": "game.${name}.filter(c, c != card)"
                }
              }
            ]
          }
        }
      }
    },
    "pokerHand": {
      "doc": "The best poker hand in a list of cards, as one number: a higher number beats a lower one and equal numbers tie. Cards are numbered as `deck` numbers them: rank `c / 4 + 2` and suit `c % 4`. Any number of cards may be given; fewer than five make no straight and no flush. Emits derived values of the kind, the best of them `hand${of}` and its kind of hand `category${of}`, and the tables `place` and `category`. `of` is a suffix, so one kind can rank two lists.",
      "params": {
        "kind": {
          "doc": "The kind that holds the cards."
        },
        "cards": {
          "doc": "Expression over `self` for the cards."
        },
        "of": {
          "doc": "Suffix of every derived value emitted.",
          "default": ""
        }
      },
      "emits": {
        "tables": {
          "place": [
            50625,
            3375,
            225,
            15,
            1
          ],
          "category": [
            "high card",
            "pair",
            "two pair",
            "three of a kind",
            "straight",
            "flush",
            "full house",
            "four of a kind",
            "straight flush"
          ]
        },
        "kinds": {
          "${kind}": {
            "derived": {
              "cards${of}": {
                "type": "list<int>",
                "value": "${cards}"
              },
              "counts${of}": {
                "type": "list<int>",
                "doc": "How many cards of each rank are held, indexed by rank (2 to 14).",
                "value": "range(15).map(r, self.cards${of}.filter(c, c / 4 + 2 == r).size())"
              },
              "groups${of}": {
                "type": "list<int>",
                "doc": "The ranks held, the most copies first and then the highest, padded with zeros.",
                "value": "cel.bind(held, range(15).filter(r, self.counts${of}[r] > 0),\n  sortBy(held, held.map(r, -(self.counts${of}[r] * 100 + r))) + [0, 0, 0, 0, 0])"
              },
              "flush${of}": {
                "type": "list<int>",
                "doc": "The ranks in a suit that holds five or more cards, highest first. Empty without a flush.",
                "value": "cel.bind(ranks, self.cards${of}.filter(c, self.cards${of}.filter(d, d % 4 == c % 4).size() >= 5).map(c, c / 4 + 2),\n  sortBy(ranks, ranks.map(r, -r)))"
              },
              "straight${of}": {
                "type": "int",
                "doc": "The top rank of the best straight, or 0. The ace also plays low.",
                "value": "([0] + range(10).map(i, i + 5).filter(h, range(5).all(k, self.counts${of}[h - k == 1 ? 14 : h - k] > 0))).max()"
              },
              "straightFlush${of}": {
                "type": "int",
                "value": "([0] + range(10).map(i, i + 5).filter(h, range(5).all(k, (h - k == 1 ? 14 : h - k) in self.flush${of}))).max()"
              },
              "category${of}": {
                "type": "int",
                "doc": "The kind of hand, as an index into tables.category.",
                "value": "cel.bind(most, self.counts${of}[self.groups${of}[0]], cel.bind(next, self.counts${of}[self.groups${of}[1]],\n  self.straightFlush${of} > 0 ? 8\n  : most == 4 ? 7\n  : most == 3 && next >= 2 ? 6\n  : self.flush${of}.size() > 0 ? 5\n  : self.straight${of} > 0 ? 4\n  : most == 3 ? 3\n  : most == 2 && next == 2 ? 2\n  : most == 2 ? 1\n  : 0))"
              },
              "kickers${of}": {
                "type": "list<int>",
                "doc": "The five numbers that break a tie between two hands of the same category, most important first.",
                "value": "cel.bind(g, self.groups${of},\n  self.category${of} == 8 ? [self.straightFlush${of}, 0, 0, 0, 0]\n  : self.category${of} == 7 ? [g[0], ([0] + range(15).filter(r, self.counts${of}[r] > 0 && r != g[0])).max(), 0, 0, 0]\n  : self.category${of} == 6 ? [g[0], g[1], 0, 0, 0]\n  : self.category${of} == 5 ? range(5).map(i, self.flush${of}[i])\n  : self.category${of} == 4 ? [self.straight${of}, 0, 0, 0, 0]\n  : self.category${of} == 3 ? [g[0], g[1], g[2], 0, 0]\n  : self.category${of} == 2 ? [g[0], g[1], ([0] + range(15).filter(r, self.counts${of}[r] > 0 && r != g[0] && r != g[1])).max(), 0, 0]\n  : self.category${of} == 1 ? [g[0], g[1], g[2], g[3], 0]\n  : [g[0], g[1], g[2], g[3], g[4]])"
              },
              "hand${of}": {
                "type": "int",
                "doc": "The best five-card hand as one number. A higher number beats a lower one; equal numbers split.",
                "value": "self.category${of} * 759375 + range(5).map(i, self.kickers${of}[i] * tables.place[i]).sum()"
              }
            }
          }
        }
      }
    },
    "bettingRound": {
      "doc": "A round of betting. Play passes clockwise by `chair` from the chair after `game.last`, until everyone still in has matched `game.bet` and has acted since the last full raise. A player who is all in is skipped. A raise for less leaves the betting closed to those who have acted, until such raises come to `reopens` between them. Emits the players' chips and stakes, the `bets` report told to the player about to act, the intents `fold`, `check`, `call`, `raise` and `allIn`, and the procedures `pay`, `newRound` and `bettingRound`. What a raise may be is `min`, `max`, `step` and `canRaise`: expressions an offer reads, so over `actor`, `reports.bets` and public facts. A raise by `game.minRaise` or more reopens the betting, so `min` is never below the bet plus that. It reads the `chair` that `chairs` gives the kind.",
      "params": {
        "kind": {
          "doc": "The agent kind that bets."
        },
        "min": {
          "doc": "Expression for the lowest stake a full bet or raise may make."
        },
        "max": {
          "doc": "Expression for the highest stake a bet or raise may make. No player stakes more than they hold.",
          "default": "actor.staked + actor.chips"
        },
        "step": {
          "doc": "Expression for the step between the two.",
          "default": "1"
        },
        "canRaise": {
          "doc": "Expression for whether the round still allows a raise, such as under a cap.",
          "default": "true"
        },
        "reopens": {
          "doc": "Expression for how much above their stake a player who has acted must face to raise again. Short all-ins add up.",
          "default": "reports.bets[0].fields.minRaise"
        },
        "tell": {
          "doc": "A procedure with params `by` (the kind), `did` (the intent's name) and `at`, that each of the five intents calls last, to say who is told of it, such as `witness`'s `actedToOthers`. The default tells no one.",
          "default": "untold"
        },
        "at": {
          "doc": "Expression for the time an action is told as, such as the hand's number.",
          "default": "0"
        }
      },
      "emits": {
        "globals": {
          "bet": {
            "type": "int",
            "default": 0,
            "doc": "What each player must have staked this round to stay in."
          },
          "minRaise": {
            "type": "int",
            "default": 0,
            "doc": "The size of the last full raise; a raise must be at least as big."
          },
          "last": {
            "type": "int",
            "default": 0,
            "doc": "The chair that acted last; play passes to its left."
          },
          "raises": {
            "type": "int",
            "default": 0,
            "doc": "The bets and raises made with `raise` this round. A ruleset with a cap makes it public."
          }
        },
        "kinds": {
          "${kind}": {
            "fields": {
              "chips": {
                "type": "int",
                "public": true
              },
              "staked": {
                "type": "int",
                "default": 0,
                "public": true,
                "doc": "Chips put in on this round."
              },
              "committed": {
                "type": "int",
                "default": 0,
                "public": true,
                "doc": "Chips put in on this hand and not yet awarded."
              },
              "folded": {
                "type": "bool",
                "default": false,
                "public": true
              },
              "acted": {
                "type": "bool",
                "default": false,
                "public": true,
                "doc": "Has acted since the last full raise."
              }
            },
            "derived": {
              "canAct": {
                "type": "bool",
                "value": "!self.folded && self.chips > 0"
              }
            },
            "checks": [
              {
                "that": "self.chips >= 0 && self.staked >= 0 && self.committed >= 0",
                "message": "chips cannot go below zero"
              }
            ]
          }
        },
        "reports": {
          "bets": {
            "recall": false,
            "fields": {
              "bet": "int",
              "minRaise": "int"
            }
          }
        },
        "procedures": {
          "untold": {
            "doc": "Tells no one of a betting action.",
            "params": {
              "by": "${kind}",
              "did": "string",
              "at": "int"
            },
            "do": []
          },
          "pay": {
            "doc": "Moves chips from a player's stack into the pot, as part of the stake.",
            "params": {
              "player": "${kind}",
              "amount": "int"
            },
            "do": [
              {
                "set": {
                  "player.chips": "player.chips - amount",
                  "player.staked": "player.staked + amount",
                  "player.committed": "player.committed + amount"
                }
              }
            ]
          },
          "newRound": {
            "doc": "Clears the stakes for a new round. Play starts on the left of chair `last`.",
            "params": {
              "minRaise": "int",
              "last": "int"
            },
            "do": [
              {
                "set": {
                  "game.bet": 0,
                  "game.minRaise": "minRaise",
                  "game.raises": 0,
                  "game.last": "last"
                }
              },
              {
                "each": "player",
                "in": "all.${kind}",
                "do": [
                  {
                    "set": {
                      "player.staked": 0,
                      "player.acted": false
                    }
                  }
                ]
              }
            ]
          },
          "bettingRound": {
            "doc": "Play passes clockwise until everyone still in has matched the bet and has acted since the last full raise. A player who is all in is skipped.",
            "do": [
              {
                "while": "all.${kind}.filter(p, !p.folded).size() > 1 && all.${kind}.exists(p, p.canAct\n  && (p.staked < game.bet || (!p.acted && all.${kind}.filter(q, q.canAct).size() > 1)))",
                "do": [
                  {
                    "let": {
                      "n": "all.${kind}.size()",
                      "waiting": "all.${kind}.filter(p, p.canAct && (p.staked < game.bet || !p.acted))"
                    }
                  },
                  {
                    "let": {
                      "next": "sortBy(waiting, waiting.map(p, (p.chair - game.last - 1 + n) % n)).first()"
                    }
                  },
                  {
                    "observe": {
                      "to": "next",
                      "report": "bets",
                      "key": "'bets'",
                      "with": {
                        "bet": "game.bet",
                        "minRaise": "game.minRaise"
                      }
                    }
                  },
                  {
                    "prompt": {
                      "agent": "next",
                      "offer": [
                        "fold",
                        "check",
                        "call",
                        "raise",
                        "allIn"
                      ]
                    }
                  },
                  {
                    "set": {
                      "game.last": "next.chair"
                    }
                  }
                ]
              }
            ]
          }
        },
        "intents": {
          "fold": {
            "actor": "${kind}",
            "gate": "actor.staked < reports.bets[0].fields.bet",
            "effects": [
              {
                "set": {
                  "actor.folded": true,
                  "actor.acted": true
                }
              },
              {
                "call": "${tell}",
                "with": {
                  "by": "actor",
                  "did": "'fold'",
                  "at": "${at}"
                }
              }
            ]
          },
          "check": {
            "actor": "${kind}",
            "gate": "actor.staked == reports.bets[0].fields.bet",
            "effects": [
              {
                "set": {
                  "actor.acted": true
                }
              },
              {
                "call": "${tell}",
                "with": {
                  "by": "actor",
                  "did": "'check'",
                  "at": "${at}"
                }
              }
            ]
          },
          "call": {
            "doc": "Match the bet, or go all in for less.",
            "actor": "${kind}",
            "gate": "actor.staked < reports.bets[0].fields.bet",
            "effects": [
              {
                "call": "pay",
                "with": {
                  "player": "actor",
                  "amount": "min(actor.chips, game.bet - actor.staked)"
                }
              },
              {
                "set": {
                  "actor.acted": true
                }
              },
              {
                "call": "${tell}",
                "with": {
                  "by": "actor",
                  "did": "'call'",
                  "at": "${at}"
                }
              }
            ]
          },
          "raise": {
            "doc": "Bet or raise so that the stake for the round is `to`.",
            "actor": "${kind}",
            "params": {
              "to": {
                "type": "int",
                "range": {
                  "min": "${min}",
                  "max": "min(${max}, actor.staked + actor.chips)",
                  "step": "${step}"
                }
              }
            },
            "gate": [
              "!actor.acted || reports.bets[0].fields.bet - actor.staked >= (${reopens})",
              "all.${kind}.exists(p, p.id != actor.id && p.canAct)",
              "${canRaise}"
            ],
            "effects": [
              {
                "if": "to - game.bet >= game.minRaise",
                "then": [
                  {
                    "set": {
                      "game.minRaise": "to - game.bet"
                    }
                  },
                  {
                    "each": "other",
                    "in": "all.${kind}.filter(p, p.id != actor.id)",
                    "do": [
                      {
                        "set": {
                          "other.acted": false
                        }
                      }
                    ]
                  }
                ]
              },
              {
                "call": "pay",
                "with": {
                  "player": "actor",
                  "amount": "to - actor.staked"
                }
              },
              {
                "set": {
                  "game.bet": "to",
                  "game.raises": "game.raises + 1",
                  "actor.acted": true
                }
              },
              {
                "call": "${tell}",
                "with": {
                  "by": "actor",
                  "did": "'raise'",
                  "at": "${at}"
                }
              }
            ]
          },
          "allIn": {
            "doc": "Go all in for less than a full raise. By itself it does not reopen the betting.",
            "actor": "${kind}",
            "gate": [
              "!actor.acted || reports.bets[0].fields.bet - actor.staked >= (${reopens})",
              "all.${kind}.exists(p, p.id != actor.id && p.canAct)",
              "${canRaise}",
              "actor.staked + actor.chips > reports.bets[0].fields.bet",
              "actor.staked + actor.chips < (${min})"
            ],
            "effects": [
              {
                "let": {
                  "to": "actor.staked + actor.chips"
                }
              },
              {
                "call": "pay",
                "with": {
                  "player": "actor",
                  "amount": "actor.chips"
                }
              },
              {
                "set": {
                  "game.bet": "to",
                  "actor.acted": true
                }
              },
              {
                "call": "${tell}",
                "with": {
                  "by": "actor",
                  "did": "'allIn'",
                  "at": "${at}"
                }
              }
            ]
          }
        }
      }
    },
    "pots": {
      "doc": "Pays out what the players have committed, a layer at a time from the smallest amount any remaining player put in: each layer is a main or a side pot and goes to the best score among those who paid into it. A player left alone in a layer takes it. Tied scores split, and an odd chip goes to the lowest `odd` first. Emits the signal `pot.win` and the procedure `awardPots`. It reads the `committed`, `folded` and `chips` that `bettingRound` gives the kind.",
      "params": {
        "kind": {
          "doc": "The agent kind that bets."
        },
        "score": {
          "doc": "Expression over `p` for what wins: the higher number."
        },
        "odd": {
          "doc": "Expression over `p`, and `n` the number of players, that orders tied winners for the odd chips."
        }
      },
      "emits": {
        "signals": {
          "pot.win": {
            "params": {
              "player": "${kind}",
              "amount": "int"
            },
            "doc": "A pot or a side pot goes to a player."
          }
        },
        "procedures": {
          "awardPots": {
            "do": [
              {
                "let": {
                  "n": "all.${kind}.size()"
                }
              },
              {
                "while": "all.${kind}.exists(p, !p.folded && p.committed > 0)",
                "do": [
                  {
                    "let": {
                      "live": "all.${kind}.filter(p, !p.folded && p.committed > 0)"
                    }
                  },
                  {
                    "let": {
                      "level": "live.map(p, p.committed).min()"
                    }
                  },
                  {
                    "let": {
                      "share": "all.${kind}.map(p, min(p.committed, level)).sum()",
                      "best": "live.size() == 1 ? 0 : live.map(p, ${score}).max()"
                    }
                  },
                  {
                    "let": {
                      "winners": "live.size() == 1 ? live\n  : cel.bind(tied, live.filter(p, (${score}) == best), sortBy(tied, tied.map(p, ${odd})))"
                    }
                  },
                  {
                    "each": "player",
                    "in": "all.${kind}",
                    "do": [
                      {
                        "set": {
                          "player.committed": "max(0, player.committed - level)"
                        }
                      }
                    ]
                  },
                  {
                    "each": "i",
                    "in": "range(winners.size())",
                    "do": [
                      {
                        "let": {
                          "winner": "winners[i]",
                          "amount": "floorDiv(share, winners.size()) + (i < share % winners.size() ? 1 : 0)"
                        }
                      },
                      {
                        "set": {
                          "winner.chips": "winner.chips + amount"
                        }
                      },
                      {
                        "emit": "pot.win",
                        "with": {
                          "player": "winner",
                          "amount": "amount"
                        }
                      }
                    ]
                  }
                ]
              }
            ]
          }
        }
      }
    },
    "seats": {
      "doc": "One player for each seat, made by the rules. Emits a public agent kind with its `seat`, and the procedure `seatPlayers`, which creates one of the kind for each of the ruleset's `seats`, in their order. A game whose scenario places its own players declares their kind itself.",
      "params": {
        "kind": {
          "doc": "The kind of the players.",
          "default": "player"
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "public": true,
            "agent": {
              "seat": "seat"
            },
            "fields": {
              "seat": {
                "type": "seat",
                "public": true
              }
            }
          }
        },
        "procedures": {
          "seatPlayers": {
            "do": [
              {
                "each": "s",
                "in": "seats",
                "do": [
                  {
                    "create": {
                      "kind": "${kind}",
                      "fields": {
                        "seat": "s"
                      }
                    }
                  }
                ]
              }
            ]
          }
        }
      }
    },
    "chairs": {
      "doc": "Players in chairs around a table. Emits the public field `chair`, numbered from 0 clockwise, and the checks that the number is in range and that no two share one.",
      "params": {
        "kind": {
          "doc": "The kind that sits."
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "chair": {
                "type": "int",
                "public": true,
                "doc": "Position at the table, clockwise from 0."
              }
            },
            "checks": [
              {
                "that": "self.chair >= 0 && self.chair < all.${kind}.size()",
                "message": "chairs are numbered from 0"
              },
              {
                "that": "all.${kind}.filter(p, p.chair == self.chair).size() == 1",
                "message": "two players cannot share a chair"
              }
            ]
          }
        }
      }
    },
    "onePerSquare": {
      "doc": "Entities that stand on a grid, one to a square. Emits the public field `pos`, a check of where one may stand and a check that no two of the kind share a square.",
      "params": {
        "kind": {
          "doc": "The kind that stands on the board."
        },
        "where": {
          "doc": "Expression over `self` for where one may stand.",
          "default": "inBounds(self.pos)"
        },
        "off": {
          "doc": "The message when one stands elsewhere."
        },
        "shared": {
          "doc": "The message when two share a square."
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "pos": {
                "type": "cell",
                "public": true
              }
            },
            "checks": [
              {
                "that": "${where}",
                "message": "${off}"
              },
              {
                "that": "all.${kind}.filter(p, p.pos == self.pos).size() == 1",
                "message": "${shared}"
              }
            ]
          }
        }
      }
    },
    "advance": {
      "doc": "Pieces of two seats that face each other across a board. Emits the public field `owner` and the derived values `forward`, the row step that goes toward the other side, and `farRow`, the row a piece reaches at the far end.",
      "params": {
        "kind": {
          "doc": "The kind of the pieces."
        },
        "up": {
          "doc": "The seat that moves toward higher rows."
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "owner": {
                "type": "seat",
                "public": true
              }
            },
            "derived": {
              "forward": {
                "type": "int",
                "value": "self.owner == '${up}' ? 1 : -1"
              },
              "farRow": {
                "type": "int",
                "value": "self.owner == '${up}' ? space.height - 1 : 0"
              }
            }
          }
        }
      }
    },
    "quietCount": {
      "doc": "The count of quiet moves toward a draw. Emits the global `quiet` and the procedure `countQuiet`, which adds one for a quiet move and starts again at 0 for any other. The ruleset says which moves are quiet, and the scenario how many make a draw. A ruleset may make the global public.",
      "params": {},
      "emits": {
        "globals": {
          "quiet": {
            "type": "int",
            "default": 0
          }
        },
        "procedures": {
          "countQuiet": {
            "params": {
              "quiet": "bool"
            },
            "do": [
              {
                "set": {
                  "game.quiet": "quiet ? game.quiet + 1 : 0"
                }
              }
            ]
          }
        }
      }
    },
    "blocked": {
      "doc": "A player with no legal move ends the game. Emits the global `blocked`, the seat that had none, and the procedure `block`, which records the seat and asks the scenario's end conditions at `blocked`, before anyone else moves.",
      "params": {},
      "emits": {
        "globals": {
          "blocked": {
            "type": "string",
            "default": "",
            "doc": "The seat that had no legal move."
          }
        },
        "procedures": {
          "block": {
            "params": {
              "who": "seat"
            },
            "do": [
              {
                "set": {
                  "game.blocked": "who"
                }
              },
              {
                "evaluateEnd": "blocked"
              }
            ]
          }
        }
      }
    },
    "repetition": {
      "doc": "How often each position has stood. A position is a string: a head, such as whose move it is, then a text for each piece in board order, row by row. Emits the global `seen` and the procedure `countPosition`, which counts the position as it stands with `next` to move and returns how often it now has. Two positions are the same when their strings are, so the texts say all that tells positions apart. A ruleset may make the global public.",
      "params": {
        "kind": {
          "doc": "The kind of the pieces, each with a `pos`."
        },
        "head": {
          "doc": "Expression over `next`, the seat to move, for the start of the string."
        },
        "text": {
          "doc": "Expression over `q`, one piece, for what it adds to the string."
        }
      },
      "emits": {
        "globals": {
          "seen": {
            "type": "map<string,int>",
            "default": {}
          }
        },
        "procedures": {
          "countPosition": {
            "params": {
              "next": "seat"
            },
            "returns": {
              "count": "int"
            },
            "do": [
              {
                "let": {
                  "key": "${head}"
                }
              },
              {
                "each": "q",
                "in": "sortBy(all.${kind}, all.${kind}.map(p, p.pos.y * space.width + p.pos.x))",
                "do": [
                  {
                    "let": {
                      "key": "key + (${text})"
                    }
                  }
                ]
              },
              {
                "set": {
                  "game.seen[key]": "(key in game.seen ? game.seen[key] : 0) + 1"
                }
              },
              {
                "let": {
                  "count": "game.seen[key]"
                }
              }
            ]
          }
        }
      }
    },
    "showdown": {
      "doc": "Private cards that are shown only at a contested showdown. Emits the list of cards, which an engine's view of a seat shows to its owner, and to everyone for a hand still in at a showdown, the `hands` report, and the procedures `showHands` and `takeHands`. When more than one hand is in, `showHands` sets the street to `showdown` and tells every player each live one. `takeHands` withdraws and forgets what one player was told. It reads the `folded` that `bettingRound` gives the kind, and the ruleset declares the street global, an enum with a `showdown` value.",
      "params": {
        "kind": {
          "doc": "The agent kind that holds the cards."
        },
        "cards": {
          "doc": "The name of the field of private cards."
        },
        "street": {
          "doc": "The name of the street global.",
          "default": "street"
        }
      },
      "emits": {
        "kinds": {
          "${kind}": {
            "fields": {
              "${cards}": {
                "type": "list<int>",
                "default": [],
                "visible": "viewer == self || (game.${street} == 'showdown' && !self.folded)"
              }
            }
          }
        },
        "reports": {
          "hands": {
            "fields": {
              "player": "string",
              "cards": "list<int>"
            }
          }
        },
        "procedures": {
          "showHands": {
            "do": [
              {
                "if": "all.${kind}.filter(p, !p.folded).size() > 1",
                "then": [
                  {
                    "set": {
                      "game.${street}": "'showdown'"
                    }
                  },
                  {
                    "each": "watcher",
                    "in": "all.${kind}",
                    "do": [
                      {
                        "each": "shown",
                        "in": "all.${kind}.filter(p, !p.folded)",
                        "do": [
                          {
                            "observe": {
                              "to": "watcher",
                              "report": "hands",
                              "key": "shown.id",
                              "with": {
                                "player": "shown.id",
                                "cards": "shown.${cards}"
                              }
                            }
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
          },
          "takeHands": {
            "params": {
              "watcher": "${kind}"
            },
            "do": [
              {
                "withdraw": {
                  "to": "watcher",
                  "report": "hands"
                }
              },
              {
                "forget": {
                  "to": "watcher",
                  "report": "hands"
                }
              }
            ]
          }
        }
      }
    }
  }
};
