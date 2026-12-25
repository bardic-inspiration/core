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
    "bettingRound": {
      "doc": "A round of betting. Play passes clockwise by `chair` from the chair after `game.last`, until everyone still in has matched `game.bet` and has acted since the last full raise. A player who is all in is skipped. Emits the players' chips and stakes, the `bets` report told to the player about to act, the intents `fold`, `check`, `call`, `raise` and `allIn`, and the procedures `pay`, `newRound` and `bettingRound`. What a raise may be is `min`, `max`, `step` and `canRaise`: expressions an offer reads, so over `actor`, `reports.bets` and public facts. A raise by `game.minRaise` or more reopens the betting, so `min` is never below the bet plus that.",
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
          }
        },
        "kinds": {
          "${kind}": {
            "fields": {
              "chair": {
                "type": "int",
                "public": true,
                "doc": "Position at the table, clockwise from 0."
              },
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
              },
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
              "!actor.acted",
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
                  "actor.acted": true
                }
              }
            ]
          },
          "allIn": {
            "doc": "Go all in for less than a full raise; does not reopen the betting.",
            "actor": "${kind}",
            "gate": [
              "!actor.acted",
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
              }
            ]
          }
        }
      }
    }
  }
};
