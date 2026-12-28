package com.stockyandere.mvstoryboard;

final class BackExit {
    private static final long WINDOW_MS = 2000;
    private long first = -1;

    boolean press(long now) {
        if (first >= 0 && now >= first && now - first <= WINDOW_MS) {
            reset();
            return true;
        }
        first = now;
        return false;
    }

    void reset() { first = -1; }
}
