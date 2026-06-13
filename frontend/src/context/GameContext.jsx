import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { api } from '../utils/api';

const GameContext = createContext(null);

export function GameProvider({ children }) {
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [streak, setStreak] = useState(0);
  const [xpPopup, setXpPopup] = useState(null);
  const [levelUpPopup, setLevelUpPopup] = useState(false);

  const addXp = useCallback((amount) => {
    setXp(prev => {
      const newXp = prev + amount;
      const calculatedLevel = Math.floor(newXp / 200) + 1;
      setLevel(prevLevel => {
        if (calculatedLevel > prevLevel) {
          setLevelUpPopup(true);
          setTimeout(() => setLevelUpPopup(false), 3000);
          return calculatedLevel;
        }
        return prevLevel;
      });
      return newXp;
    });
    setXpPopup({ amount, id: Date.now() });
    setTimeout(() => setXpPopup(null), 2000);
  }, []);

  const syncFromServer = useCallback((data) => {
    if (data.xp !== undefined) setXp(data.xp);
    if (data.level !== undefined) setLevel(data.level);
    if (data.streak !== undefined) setStreak(data.streak);
  }, []);

  useEffect(() => {
    api.getProfile()
      .then(p => {
        if (p) {
          syncFromServer({ xp: p.xp, level: p.level, streak: p.streak });
        }
      })
      .catch(err => console.error("Error syncing profile on load:", err));
  }, [syncFromServer]);

  return (
    <GameContext.Provider value={{ xp, level, streak, xpPopup, levelUpPopup, addXp, syncFromServer, setLevelUpPopup }}>
      {children}
    </GameContext.Provider>
  );
}

export const useGame = () => useContext(GameContext);
