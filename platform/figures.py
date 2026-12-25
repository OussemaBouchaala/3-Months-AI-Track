"""The matplotlib backend for labs (MPLBACKEND=module://figures): plt.show() saves the open
figures as PNG files, which Bench displays under the program's output."""
import os

from matplotlib._pylab_helpers import Gcf
from matplotlib.backends.backend_agg import FigureCanvasAgg as FigureCanvas  # noqa: F401 (matplotlib looks it up)

saved = 0


def show(*args, **kwargs):
    global saved
    for manager in Gcf.get_all_fig_managers():
        saved += 1
        path = os.path.join(os.environ["BENCH_OUT"], f"figure{saved:03d}.png")
        manager.canvas.figure.savefig(path, dpi=160, bbox_inches="tight")
    Gcf.destroy_all()
