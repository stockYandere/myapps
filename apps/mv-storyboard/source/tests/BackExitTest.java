package com.stockyandere.mvstoryboard;

public class BackExitTest {
    public static void main(String[] args) {
        BackExit gate = new BackExit();
        assert !gate.press(0);
        assert gate.press(2000);
        assert !gate.press(2500);
        assert !gate.press(4501);
        assert gate.press(4700);
        assert !gate.press(5000);
        gate.reset();
        assert !gate.press(5100);
        assert gate.press(5300);
        System.out.println("Double back, timeout and interruption passed.");
    }
}
