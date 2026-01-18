import vgamepad as vg
import time
import random
import threading
import configparser
import sys
import ctypes

class BotController:
    def __init__(self):
        # --- 1. SÉCURITÉ ANTI-PAUSE (SANS MODIFIER TA LOGIQUE) ---
        # Détache le script de la console du logiciel parent pour éviter d'être suspendu avec lui
        if sys.platform == "win32":
            try:
                ctypes.windll.kernel32.FreeConsole()
            except:
                pass

        # Empêche la mise en veille
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000003)
        
        # Priorité Haute
        process = ctypes.windll.kernel32.GetCurrentProcess()
        ctypes.windll.kernel32.SetPriorityClass(process, 0x00000080)

        # Force la précision du Timer à 1ms (crucial pour l'arrière-plan)
        ctypes.windll.winmm.timeBeginPeriod(1)
        
        # -----------------------------------------------------

        self.running = True
        self.gamepads = []
        self.config = configparser.ConfigParser()
        self.config_path = "config.ini"
        self.load_settings()

    def load_settings(self):
        self.config.read(self.config_path)
        self.nb_bots = self.config.getint('Settings', 'nb_bots', fallback=1)
        self.look_intensity = self.getfloat('Movement', 'look_intensity', 0.55)
        self.move_intensity = self.getfloat('Movement', 'move_intensity', 0.85)
        self.forward_intensity = self.getfloat('Movement', 'forward_intensity', 0.83)
        self.min_move = self.getfloat('Movement', 'min_movement_duration', 2.77)
        self.max_move = self.getfloat('Movement', 'max_movement_duration', 6.23)
        self.min_break = self.getfloat('Movement', 'min_break_duration', 2.61)
        self.max_break = self.getfloat('Movement', 'max_break_duration', 7.11)
        self.afk_interval = self.getfloat('AntiAFK', 'interval', 37.81)
        self.rb_duration = self.getfloat('AntiAFK', 'right_bumper_duration', 0.13)
        self.lb_duration = self.getfloat('AntiAFK', 'left_bumper_duration', 0.14)
        self.afk_delay = self.getfloat('AntiAFK', 'delay_between_buttons', 1.01)

    def getfloat(self, section, key, fallback):
        try: return self.config.getfloat(section, key, fallback=fallback)
        except: return fallback

    def create_gamepads(self):
        for i in range(self.nb_bots):
            try:
                self.gamepads.append({
                    'device': vg.VX360Gamepad(),
                    'last_x_pos': 0.0, 'last_y_pos': 0.0, 
                    'last_look_x': 0.0
                })
            except Exception as e:
                pass

    def execute_move(self, x_target, y_target):
        if not self.running: return
        duration = random.uniform(self.min_move, self.max_move)
        end_time = time.time() + duration
        while time.time() < end_time and self.running:
            for p in self.gamepads:
                dev = p['device']
                p['last_x_pos'] += (x_target - p['last_x_pos']) * 0.15
                p['last_y_pos'] += (y_target - p['last_y_pos']) * 0.15
                dev.left_joystick_float(p['last_x_pos'], p['last_y_pos'])
                dev.right_joystick_float(random.uniform(-0.2, 0.2) * self.look_intensity, 0.0)
                dev.update()
            
            # Utilise un sleep très court pour garder le thread "vivant" aux yeux de Windows
            time.sleep(0.010) 
        
        for p in self.gamepads: p['device'].reset(); p['device'].update()
        time.sleep(random.uniform(self.min_break, self.max_break))

    def movement_loop(self):
        while self.running:
            self.execute_move(0.0, 1.0 * self.forward_intensity)
            self.execute_move(-1.0 * self.move_intensity, 0.0)
            self.execute_move(1.0 * self.move_intensity, 0.0)
            self.execute_move(0.0, -1.0 * self.forward_intensity)

    def anti_afk_loop(self):
        while self.running:
            time.sleep(self.afk_interval)
            for p in self.gamepads:
                dev = p['device']
                dev.press_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_RIGHT_SHOULDER)
                dev.update(); time.sleep(self.rb_duration)
                dev.release_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_RIGHT_SHOULDER)
                dev.update(); time.sleep(self.afk_delay)
                dev.press_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_LEFT_SHOULDER)
                dev.update(); time.sleep(self.lb_duration)
                dev.release_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_LEFT_SHOULDER)
                dev.update()

    def run(self):
        self.create_gamepads()
        # On utilise des threads daemon pour être sûr qu'ils ne soient pas bloqués par l'UI
        t1 = threading.Thread(target=self.movement_loop, daemon=True)
        t2 = threading.Thread(target=self.anti_afk_loop, daemon=True)
        t1.start()
        t2.start()
        
        try:
            while self.running:
                # Un heartbeat constant pour empêcher Windows de considérer le script comme inactif
                time.sleep(0.5)
        except (KeyboardInterrupt, SystemExit):
            ctypes.windll.winmm.timeEndPeriod(1)
            self.running = False

if __name__ == "__main__":
    bot = BotController()
    bot.run()