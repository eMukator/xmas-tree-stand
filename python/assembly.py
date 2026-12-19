"""Sestava: transformace dilu (pouziva kontrola i prohlizec)."""
import math, numpy as np
import model as M

def rz(deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    T = np.eye(4); T[:2, :2] = [[c, -s], [s, c]]; return T

def tr(x, y, z):
    T = np.eye(4); T[:3, 3] = [x, y, z]; return T

ROT_Y_M90 = np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1]], float)  # lokalni z -> -x
ROT_X_180 = np.diag([1, -1, -1, 1.0])

def screw_T(k, head_gap=8.0):
    # spodni plocha hlavy (lokalni z = KNOB_H) na polomeru COLLAR_END + head_gap
    return rz(45 + 90 * k) @ tr(M.COLLAR_END + head_gap + M.KNOB_H, 0, M.SCREW_Z) @ ROT_Y_M90

def pad_T(k, head_gap=8.0):
    z_face = M.KNOB_H + M.THREAD_LEN + M.NECK_L + 8.4  # lic patky v lokalnich z sroubu
    return screw_T(k, head_gap) @ tr(0, 0, z_face) @ ROT_X_180 @ rz(90)

def instances(head_gap=8.0):
    """(nazev dilu, matice 4x4, smer rozlozeni)"""
    out = [("stred_valec", np.eye(4), (0, 0, 0))]
    for k in range(4):
        a = math.radians(90 * k)
        out.append(("noha_vnitrni", rz(90 * k), (0, 0, -1)))
        out.append(("noha_vnejsi", rz(90 * k), (math.cos(a) * 0.6, math.sin(a) * 0.6, -1.4)))
        b = math.radians(45 + 90 * k)
        out.append(("sroub", screw_T(k, head_gap), (math.cos(b), math.sin(b), 0)))
        out.append(("patka", pad_T(k, head_gap), (-math.cos(b) * 0.5, -math.sin(b) * 0.5, 0)))
    return out
