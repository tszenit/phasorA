import type { Localized } from "../i18n";
import type { Discipline, Level } from "../store/types";

export interface ModelEntry {
  id: string;
  name: string;
  discipline: Discipline;
  level: Level;
  language: "Julia" | "Python" | "C / CLI" | "MATLAB / Python" | "XML";
  licence: string;
  architecture: Localized;
  summary: Localized;
  tags: string[];
  snippet: string;
  url: string;
  paper?: { label: string; url: string };
  own?: boolean;
}

const doi = (label: string, id: string) => ({ label, url: `https://doi.org/${id}` });
const arxiv = (label: string, id: string) => ({ label, url: `https://arxiv.org/abs/${id}` });

export const MODELS: ModelEntry[] = [
  {
    id: "phasornet", name: "PhasorNet-0", discipline: "mri", level: 3, language: "Python", licence: "PhasorA", own: true, url: "",
    architecture: { en: "Unrolled network: 6 cascades of a small CNN and data consistency, 84,732 parameters", es: "Red desenrollada: 6 cascadas de una CNN pequeña y consistencia de datos, 84.732 parámetros", de: "Entrolltes Netz: 6 Kaskaden aus kleinem CNN und Datenkonsistenz, 84.732 Parameter" },
    summary: { en: "The reconstruction network of this app. Trained in PyTorch on digital phantoms and run in your browser. Not validated on clinical data.", es: "La red de reconstrucción de esta app. Se entrenó en PyTorch con fantomas digitales y corre en tu navegador. No está validada con datos clínicos.", de: "Das Rekonstruktionsnetz dieser App. In PyTorch mit digitalen Phantomen trainiert, läuft es in Ihrem Browser. Nicht an klinischen Daten validiert." },
    tags: ["reconstruction", "unrolled", "PyTorch"], paper: arxiv("MoDL, Aggarwal et al.", "1712.02862"),
    snippet: `import torch
from model import PhasorNet          # ml/model.py

net = PhasorNet(cascades=6, ch=24)
y = torch.randn(1, 256, 256, dtype=torch.complex64)
mask = torch.rand(1, 256, 256) < 0.25
image = net(y * mask, mask, sigma=torch.tensor([0.02]))
print(image.abs().shape)`,
  },
  {
    id: "koma", name: "KomaMRI.jl", discipline: "mri", level: 2, language: "Julia", licence: "MIT", url: "https://github.com/JuliaHealth/KomaMRI.jl",
    architecture: { en: "Bloch simulator with vendor-neutral GPU kernels", es: "Simulador de Bloch con kernels de GPU para cualquier fabricante", de: "Bloch-Simulator mit herstellerunabhängigen GPU-Kernels" },
    summary: { en: "Simulates the MRI signal of moving phantoms from any pulse sequence. Created at the Pontificia Universidad Católica de Chile.", es: "Simula la señal de resonancia de fantomas en movimiento con cualquier secuencia de pulsos. Nació en la Pontificia Universidad Católica de Chile.", de: "Simuliert das MRT-Signal bewegter Phantome für beliebige Pulssequenzen. Entstanden an der Pontificia Universidad Católica de Chile." },
    tags: ["simulation", "Bloch", "GPU"], paper: doi("Castillo-Passi et al., MRM 2023", "10.1002/mrm.29635"),
    snippet: `using KomaMRI

sys = Scanner()                      # 1.5 T by default
obj = brain_phantom2D()
seq = PulseDesigner.EPI_example()
raw = simulate(obj, seq, sys)`,
  },
  {
    id: "bart", name: "BART", discipline: "mri", level: 3, language: "C / CLI", licence: "BSD-3-Clause", url: "https://github.com/mrirecon/bart",
    architecture: { en: "Iterative reconstruction toolbox: ESPIRiT, wavelets, TV, NLINV", es: "Caja de herramientas de reconstrucción iterativa: ESPIRiT, wavelets, TV, NLINV", de: "Werkzeugkasten für iterative Rekonstruktion: ESPIRiT, Wavelets, TV, NLINV" },
    summary: { en: "The reference toolbox for parallel imaging and compressed sensing, driven from the command line, Python or MATLAB.", es: "La caja de herramientas de referencia para imagen paralela y compressed sensing, desde la terminal, Python o MATLAB.", de: "Die Referenz für parallele Bildgebung und Compressed Sensing, nutzbar über Kommandozeile, Python oder MATLAB." },
    tags: ["reconstruction", "parallel imaging", "compressed sensing"],
    snippet: `bart phantom -s8 -k -x256 full                    # 8-coil k-space
bart poisson -Y256 -Z256 -y2 -z2 -C24 -v mask     # variable-density mask
bart transpose 0 2 mask mask_xy
bart fmac full mask_xy under
bart ecalib -m1 full maps                         # ESPIRiT sensitivities
bart pics -l1 -r0.005 -i50 under maps image`,
  },
  {
    id: "pulseq", name: "Pulseq / PyPulseq", discipline: "mri", level: 2, language: "MATLAB / Python", licence: "MIT", url: "https://github.com/imr-framework/pypulseq",
    architecture: { en: "Open, vendor-neutral pulse-sequence format", es: "Formato abierto de secuencias de pulsos, independiente del fabricante", de: "Offenes, herstellerneutrales Format für Pulssequenzen" },
    summary: { en: "Write a pulse sequence once in Python and run the same file on a real scanner or in KomaMRI.", es: "Escribe una secuencia de pulsos en Python y ejecuta el mismo archivo en un resonador real o en KomaMRI.", de: "Eine Pulssequenz einmal in Python schreiben und dieselbe Datei am echten Scanner oder in KomaMRI ausführen." },
    tags: ["pulse sequence", "open format"], paper: doi("Layton et al., MRM 2017", "10.1002/mrm.26235"),
    snippet: `import pypulseq as pp

seq = pp.Sequence()
rf, gz, gzr = pp.make_sinc_pulse(flip_angle=0.35, duration=2e-3, slice_thickness=5e-3,
                                 return_gz=True, use="excitation")
gx = pp.make_trapezoid("x", flat_area=256 / 0.23, flat_time=5.12e-3)
adc = pp.make_adc(256, duration=gx.flat_time, delay=gx.rise_time)
seq.add_block(rf, gz)
seq.add_block(gx, adc)
seq.write("gre.seq")`,
  },
  {
    id: "varnet", name: "VarNet (fastMRI)", discipline: "mri", level: 3, language: "Python", licence: "MIT", url: "https://github.com/facebookresearch/fastMRI",
    architecture: { en: "Variational network: unrolled gradient descent with U-Net regularisers", es: "Red variacional: descenso de gradiente desenrollado con regularizadores U-Net", de: "Variationsnetz: entrollter Gradientenabstieg mit U-Net-Regularisierern" },
    summary: { en: "End-to-end learned multi-coil reconstruction, released with the largest open raw k-space dataset.", es: "Reconstrucción multibobina aprendida de extremo a extremo, publicada junto al mayor conjunto abierto de espacio-k crudo.", de: "Ende-zu-Ende gelernte Mehrspulen-Rekonstruktion, veröffentlicht mit dem größten offenen Rohdatensatz im k-Raum." },
    tags: ["reconstruction", "unrolled", "PyTorch"], paper: doi("Hammernik et al., MRM 2018", "10.1002/mrm.26977"),
    snippet: `import torch
from fastmri.models import VarNet

net = VarNet(num_cascades=8, pools=4, chans=18)
kspace = torch.randn(1, 8, 320, 320, 2)            # coils, ky, kx, re/im
mask = torch.zeros(1, 1, 1, 320, 1, dtype=torch.bool)
mask[..., ::4, :] = True
mask[..., 148:172, :] = True
image = net(kspace * mask, mask)`,
  },
  {
    id: "monai", name: "MONAI", discipline: "mri", level: 2, language: "Python", licence: "Apache-2.0", url: "https://github.com/Project-MONAI/MONAI",
    architecture: { en: "PyTorch framework: U-Net, SwinUNETR, medical transforms and losses", es: "Framework de PyTorch: U-Net, SwinUNETR, transformaciones y pérdidas médicas", de: "PyTorch-Framework: U-Net, SwinUNETR, medizinische Transformationen und Verlustfunktionen" },
    summary: { en: "The standard starting point for segmentation, classification and registration in medical imaging.", es: "El punto de partida estándar para segmentar, clasificar y registrar imágenes médicas.", de: "Der übliche Einstieg für Segmentierung, Klassifikation und Registrierung in der medizinischen Bildgebung." },
    tags: ["segmentation", "deep learning", "PyTorch"], paper: arxiv("Cardoso et al. 2022", "2211.02701"),
    snippet: `import torch
from monai.networks.nets import UNet
from monai.losses import DiceLoss

net = UNet(spatial_dims=2, in_channels=1, out_channels=4,
           channels=(16, 32, 64, 128), strides=(2, 2, 2))
x = torch.randn(2, 1, 256, 256)
label = torch.randint(0, 4, (2, 1, 256, 256))
loss = DiceLoss(to_onehot_y=True, softmax=True)(net(x), label)
loss.backward()`,
  },
  {
    id: "medsam", name: "MedSAM", discipline: "mri", level: 2, language: "Python", licence: "Apache-2.0", url: "https://github.com/bowang-lab/MedSAM",
    architecture: { en: "Vision transformer (ViT-B) with a box prompt encoder and mask decoder", es: "Vision transformer (ViT-B) con codificador de cajas y decodificador de máscaras", de: "Vision Transformer (ViT-B) mit Box-Prompt-Encoder und Masken-Decoder" },
    summary: { en: "Segment Anything adapted to more than a million medical image–mask pairs. Draw a box, get a mask.", es: "Segment Anything adaptado con más de un millón de pares de imagen y máscara médica. Dibujas una caja y obtienes la máscara.", de: "Segment Anything, angepasst mit über einer Million medizinischer Bild-Masken-Paare. Eine Box zeichnen, eine Maske erhalten." },
    tags: ["segmentation", "foundation model", "PyTorch"], paper: doi("Ma et al., Nat. Commun. 2024", "10.1038/s41467-024-44824-z"),
    snippet: `import numpy as np
from segment_anything import SamPredictor, sam_model_registry

model = sam_model_registry["vit_b"](checkpoint="medsam_vit_b.pth")
predictor = SamPredictor(model)
predictor.set_image(image_rgb)                     # uint8, H x W x 3
mask, score, _ = predictor.predict(box=np.array([60, 80, 190, 210]),
                                   multimask_output=False)`,
  },
  {
    id: "mne", name: "MNE-Python", discipline: "neuro", level: 2, language: "Python", licence: "BSD-3-Clause", url: "https://github.com/mne-tools/mne-python",
    architecture: { en: "Signal processing, ICA, source localisation and decoding", es: "Procesamiento de señales, ICA, localización de fuentes y decodificación", de: "Signalverarbeitung, ICA, Quellenlokalisation und Dekodierung" },
    summary: { en: "The reference library for EEG, MEG and intracranial recordings. The Lab’s script runs on it.", es: "La biblioteca de referencia para EEG, MEG y registros intracraneales. El script del laboratorio se ejecuta sobre ella.", de: "Die Referenzbibliothek für EEG, MEG und intrakranielle Aufnahmen. Das Skript des Labors baut darauf auf." },
    tags: ["EEG", "MEG", "ICA"], paper: doi("Gramfort et al., Front. Neurosci. 2013", "10.3389/fnins.2013.00267"),
    snippet: `import mne
from mne.datasets import eegbci
from mne.io import read_raw_edf

path = eegbci.load_data(subjects=1, runs=[6])[0]   # imagery: hands vs feet
raw = read_raw_edf(path, preload=True)
raw.filter(1, 40).notch_filter(60)
ica = mne.preprocessing.ICA(20, random_state=0).fit(raw)
clean = ica.apply(raw.copy(), exclude=[0])`,
  },
  {
    id: "braindecode", name: "Braindecode", discipline: "neuro", level: 3, language: "Python", licence: "BSD-3-Clause", url: "https://github.com/braindecode/braindecode",
    architecture: { en: "Deep networks for raw EEG: ShallowFBCSPNet, EEGNet, Deep4Net, transformers", es: "Redes profundas para EEG crudo: ShallowFBCSPNet, EEGNet, Deep4Net, transformers", de: "Tiefe Netze für Roh-EEG: ShallowFBCSPNet, EEGNet, Deep4Net, Transformer" },
    summary: { en: "Trains decoders directly on time series, with public motor-imagery datasets one line away.", es: "Entrena decodificadores directamente sobre series de tiempo, con datos públicos de imaginación motora a una línea.", de: "Trainiert Dekoder direkt auf Zeitreihen, öffentliche Datensätze zur Bewegungsvorstellung sind eine Zeile entfernt." },
    tags: ["BCI", "deep learning", "PyTorch"], paper: doi("Schirrmeister et al., HBM 2017", "10.1002/hbm.23730"),
    snippet: `import torch
from braindecode.models import ShallowFBCSPNet

net = ShallowFBCSPNet(n_chans=22, n_outputs=4, n_times=1000,
                      final_conv_length="auto")
trials = torch.randn(8, 22, 1000)                  # 4 s at 250 Hz
print(net(trials).shape)`,
  },
  {
    id: "nilearn", name: "Nilearn", discipline: "neuro", level: 2, language: "Python", licence: "BSD-3-Clause", url: "https://github.com/nilearn/nilearn",
    architecture: { en: "General linear models, atlases and machine learning for fMRI", es: "Modelos lineales generales, atlas y aprendizaje automático para fMRI", de: "Allgemeine lineare Modelle, Atlanten und maschinelles Lernen für fMRT" },
    summary: { en: "Statistics and plots for functional MRI, from activation maps to connectomes.", es: "Estadística y gráficos para resonancia funcional, desde mapas de activación hasta conectomas.", de: "Statistik und Darstellungen für funktionelle MRT, von Aktivierungskarten bis zu Konnektomen." },
    tags: ["fMRI", "statistics"],
    snippet: `import numpy as np
from nilearn.glm.first_level import make_first_level_design_matrix
import pandas as pd

events = pd.DataFrame(dict(onset=[10, 50, 90], duration=[15] * 3,
                           trial_type=["hand", "rest", "hand"]))
frames = np.arange(60) * 2.0                       # TR = 2 s
design = make_first_level_design_matrix(frames, events, hrf_model="glover")
print(design.columns.tolist())`,
  },
  {
    id: "neuron", name: "NEURON", discipline: "neuro", level: 3, language: "Python", licence: "BSD-3-Clause", url: "https://github.com/neuronsimulator/nrn",
    architecture: { en: "Cable-equation solver with ion-channel mechanisms", es: "Solver de la ecuación del cable con mecanismos de canales iónicos", de: "Löser der Kabelgleichung mit Ionenkanal-Mechanismen" },
    summary: { en: "Simulates single neurons and networks from morphology and channel kinetics.", es: "Simula neuronas y redes a partir de su morfología y la cinética de sus canales.", de: "Simuliert einzelne Neuronen und Netzwerke aus Morphologie und Kanalkinetik." },
    tags: ["simulation", "Hodgkin–Huxley"], paper: doi("Hines & Carnevale, Neural Comput. 1997", "10.1162/neco.1997.9.6.1179"),
    snippet: `from neuron import h
h.load_file("stdrun.hoc")

soma = h.Section(name="soma")
soma.L = soma.diam = 20
soma.insert("hh")
stim = h.IClamp(soma(0.5))
stim.delay, stim.dur, stim.amp = 5, 1, 1.5
v = h.Vector().record(soma(0.5)._ref_v)
h.finitialize(-65)
h.continuerun(25)
print(f"peak {v.max():.1f} mV")`,
  },
  {
    id: "opensim", name: "OpenSim", discipline: "bio", level: 2, language: "Python", licence: "Apache-2.0", url: "https://github.com/opensim-org/opensim-core",
    architecture: { en: "Multibody dynamics with muscle–tendon actuators", es: "Dinámica multicuerpo con actuadores músculo–tendón", de: "Mehrkörperdynamik mit Muskel-Sehnen-Aktoren" },
    summary: { en: "Musculoskeletal models for gait, inverse kinematics and muscle-force estimation.", es: "Modelos musculoesqueléticos para marcha, cinemática inversa y estimación de fuerza muscular.", de: "Muskuloskelettale Modelle für Gang, inverse Kinematik und Schätzung der Muskelkräfte." },
    tags: ["gait", "multibody"], paper: doi("Seth et al., PLoS Comput. Biol. 2018", "10.1371/journal.pcbi.1006223"),
    snippet: `import opensim as osim

model = osim.Model("gait2392_simbody.osim")
state = model.initSystem()
ik = osim.InverseKinematicsTool("subject01_Setup_IK.xml")
ik.run()`,
  },
  {
    id: "fibernet", name: "FiberNet", discipline: "bio", level: 3, language: "Python", licence: "AGPL-3.0", url: "https://github.com/fsahli/FiberNet",
    architecture: { en: "Physics-informed networks constrained by the anisotropic eikonal equation", es: "Redes informadas por física, restringidas por la ecuación eikonal anisotrópica", de: "Physikinformierte Netze mit der anisotropen Eikonalgleichung als Nebenbedingung" },
    summary: { en: "Recovers cardiac fibre orientation from a few electroanatomical maps. From researchers at the Pontificia Universidad Católica de Chile and collaborators.", es: "Recupera la orientación de las fibras cardíacas desde pocos mapas electroanatómicos. De investigadores de la Pontificia Universidad Católica de Chile y colaboradores.", de: "Rekonstruiert die Faserrichtung des Herzens aus wenigen elektroanatomischen Karten. Von Forschenden der Pontificia Universidad Católica de Chile und Partnern." },
    tags: ["PINN", "electrophysiology", "fibres"], paper: arxiv("Ruiz Herrera et al. 2022", "2201.12362"),
    snippet: `import torch

# Core of the method: residual of the anisotropic eikonal equation
def eikonal_residual(phi, D, x):
    """phi: activation time, D: conduction tensor, x: points (n, 2)"""
    grad = torch.autograd.grad(phi(x).sum(), x, create_graph=True)[0]
    speed = torch.einsum("ni,nij,nj->n", grad, D(x), grad)
    return torch.sqrt(speed.clamp_min(1e-12)) - 1`,
  },
  {
    id: "delta-pinns", name: "Δ-PINNs", discipline: "bio", level: 3, language: "Python", licence: "—", url: "https://github.com/fsahli/Delta-PINNs",
    architecture: { en: "PINN on Laplace–Beltrami eigenfunctions of the domain", es: "PINN sobre autofunciones de Laplace–Beltrami del dominio", de: "PINN auf Laplace-Beltrami-Eigenfunktionen des Gebiets" },
    summary: { en: "Represents position with the geometry’s own vibration modes, so networks respect complex shapes such as atria. The repository declares no licence: ask before reusing the code.", es: "Representa la posición con los modos de vibración de la propia geometría, y así la red respeta formas complejas como las aurículas. El repositorio no declara licencia: pregunta antes de reutilizar el código.", de: "Beschreibt Positionen über die Eigenschwingungen der Geometrie, sodass Netze komplexe Formen wie Vorhöfe respektieren. Das Repository nennt keine Lizenz: vor Wiederverwendung nachfragen." },
    tags: ["PINN", "geometry"], paper: arxiv("Sahli Costabal et al. 2022", "2209.03984"),
    snippet: `import numpy as np
from scipy.sparse.linalg import eigsh
from skfem import Basis, ElementTriP1, MeshTri
from skfem.models.poisson import laplace, mass

# Input features: eigenfunctions of the Laplacian on the actual geometry
basis = Basis(MeshTri.init_circle(4), ElementTriP1())
K, M = laplace.assemble(basis), mass.assemble(basis)
values, modes = eigsh(K, k=20, M=M, sigma=-1e-3)
print(np.round(values[:4], 3), modes.shape)`,
  },
  {
    id: "deepxde", name: "DeepXDE", discipline: "bio", level: 3, language: "Python", licence: "LGPL-2.1", url: "https://github.com/lululxvi/deepxde",
    architecture: { en: "General PINN and DeepONet library with several backends", es: "Biblioteca general de PINN y DeepONet con varios backends", de: "Allgemeine Bibliothek für PINNs und DeepONets mit mehreren Backends" },
    summary: { en: "Describe a geometry, an equation and boundary conditions; it builds and trains the network.", es: "Describes una geometría, una ecuación y condiciones de borde; la biblioteca construye y entrena la red.", de: "Geometrie, Gleichung und Randbedingungen angeben; die Bibliothek baut und trainiert das Netz." },
    tags: ["PINN", "PDE", "PyTorch"], paper: doi("Lu et al., SIAM Review 2021", "10.1137/19M1274067"),
    snippet: `import deepxde as dde

def pde(r, u):                                     # pressurised tube, radial equilibrium
    du = dde.grad.jacobian(u, r)
    return dde.grad.hessian(u, r) + du / r - u / r**2

geom = dde.geometry.Interval(1.0, 1.43)
inner = dde.icbc.DirichletBC(geom, lambda r: 1.0, lambda r, on: on and dde.utils.isclose(r[0], 1.0))
data = dde.data.PDE(geom, pde, inner, num_domain=32, num_boundary=2)
model = dde.Model(data, dde.nn.FNN([1, 32, 32, 1], "tanh", "Glorot normal"))
model.compile("adam", lr=1e-3)
model.train(iterations=1000)`,
  },
  {
    id: "scikit-fem", name: "scikit-fem", discipline: "bio", level: 2, language: "Python", licence: "BSD-3-Clause", url: "https://github.com/kinnala/scikit-fem",
    architecture: { en: "Finite-element assembly in pure Python and NumPy", es: "Ensamblaje de elementos finitos en Python y NumPy puros", de: "Finite-Elemente-Assemblierung in reinem Python und NumPy" },
    summary: { en: "Write weak forms as functions and get sparse matrices. The Lab’s mesh can be exported to it.", es: "Escribes formas débiles como funciones y obtienes matrices dispersas. La malla del laboratorio se exporta a esta biblioteca.", de: "Schwache Formen als Funktionen schreiben, dünn besetzte Matrizen erhalten. Das Netz des Labors lässt sich dorthin exportieren." },
    tags: ["FEM", "PDE"], paper: doi("Gustafsson & McBain, JOSS 2020", "10.21105/joss.02369"),
    snippet: `from skfem import Basis, ElementTriP1, ElementVector, MeshTri, condense, solve
from skfem.models.elasticity import lame_parameters, linear_elasticity

mesh = MeshTri().refined(4).with_defaults()
basis = Basis(mesh, ElementVector(ElementTriP1()))
K = linear_elasticity(*lame_parameters(40.0, 0.45)).assemble(basis)   # kPa
u = basis.zeros()
u[basis.get_dofs("top").all("u^2")] = 0.05                            # 5 % stretch
u = solve(*condense(K, x=u, D=basis.get_dofs(["bottom", "top"])))`,
  },
  {
    id: "febio", name: "FEBio", discipline: "bio", level: 3, language: "XML", licence: "MIT", url: "https://github.com/febiosoftware/FEBio",
    architecture: { en: "Nonlinear finite elements for biphasic, porous and active tissue", es: "Elementos finitos no lineales para tejido bifásico, poroso y activo", de: "Nichtlineare Finite Elemente für biphasisches, poröses und aktives Gewebe" },
    summary: { en: "Finite-element solver built for biomechanics, with the constitutive laws that general packages lack.", es: "Solver de elementos finitos hecho para biomecánica, con las leyes constitutivas que faltan en los paquetes generales.", de: "Finite-Elemente-Löser für die Biomechanik, mit den Materialgesetzen, die allgemeinen Paketen fehlen." },
    tags: ["FEM", "hyperelastic"], paper: doi("Maas et al., J. Biomech. Eng. 2012", "10.1115/1.4005694"),
    snippet: `<material id="1" name="Myocardium" type="Holzapfel-Gasser-Ogden">
  <c>5.0</c>          <!-- kPa, ground matrix -->
  <k1>20.0</k1>       <!-- kPa, fibre stiffness -->
  <k2>9.0</k2>
  <kappa>0.1</kappa>  <!-- fibre dispersion, 0 to 1/3 -->
  <gamma>30</gamma>   <!-- degrees -->
  <k>2000</k>         <!-- bulk modulus -->
</material>`,
  },
];
