import Denuncia from "../models/Denuncia.js";
import Imagen from "../models/Imagen.js";
import User from "../models/User.js";
import Publicacion from "../models/Publicacion.js";
// Ver denuncias para administración

export const showDenuncias = async (req, res) => {

    try {

        const denuncias = await Denuncia.findAll({

            where: {
                resuelta: false,
                "$Imagen.Publicacion.estado$": "en_revision"
            },

            include: [

                {
                    model: Imagen,

                    include: [

                        {
                            model: Publicacion,

                            include: [
                                {
                                    model: User
                                }
                            ]
                        }
                    ]
                },

                {
                    model: User
                }
            ],

            order: [
                ["fecha", "DESC"]
            ]
        });

        // AGRUPAR DENUNCIAS POR PUBLICACIÓN

        const publicacionesMap = new Map();

        for (const denuncia of denuncias) {

            const imagen = denuncia.Imagen;

            if (!imagen || !imagen.Publicacion) {
                continue;
            }

            const publicacion = imagen.Publicacion;

            if (!publicacionesMap.has(publicacion.id)) {

                publicacionesMap.set(publicacion.id, {
                    publicacion,
                    imagen,
                    denuncias: []
                });

            }

            publicacionesMap
                .get(publicacion.id)
                .denuncias
                .push(denuncia);
        }

        const publicaciones = Array.from(
            publicacionesMap.values()
        );

        res.render("pages/adminDenuncias", {
            publicaciones,
            usuario: req.session.usuario
        });

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error", {
            codigo: "500",
            mensaje: "Error al cargar denuncias",
            descripcion: "Intentá nuevamente más tarde."
        });
    }
};

// Desestimar denuncias y restaurar publicación

export const aprobarImagen = async (req, res) => {

    const imagenId = req.params.id;

    try {

        // BUSCAR IMAGEN
        const imagen = await Imagen.findByPk(imagenId);

        if (!imagen) {

            return res.send("Imagen no encontrada");
        }

        // BUSCAR PUBLICACIÓN
        const publicacion = await Publicacion.findByPk(
            imagen.publicacion_id
        );

        if (!publicacion) {

            return res.send("Publicación no encontrada");
        }

        // RESTAURAR PUBLICACIÓN
        publicacion.estado = "activa";

        await publicacion.save();

        // RESTAURAR TODAS LAS IMÁGENES DE LA PUBLICACIÓN
        await Imagen.update(
            {
                estado: "activa"
            },
            {
                where: {
                    publicacion_id: publicacion.id
                }
            }
        );

        // BUSCAR TODAS LAS IMÁGENES DE LA PUBLICACIÓN
        const imagenes = await Imagen.findAll({
            where: {
                publicacion_id: publicacion.id
            }
        });

        // RESOLVER TODAS LAS DENUNCIAS
        for (const img of imagenes) {

            await Denuncia.update(
                {
                    resuelta: true
                },
                {
                    where: {
                        imagen_id: img.id
                    }
                }
            );
        }

        res.redirect("/admin/denuncias");

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error", {
            codigo: "500",
            mensaje: "Error al desestimar denuncias",
            descripcion: "Intentá nuevamente más tarde."
        });
    }
};

// Eliminar publicación

export const eliminarImagen = async (req, res) => {

    const imagenId = req.params.id;

    try {

        // BUSCAR IMAGEN
        const imagen = await Imagen.findByPk(imagenId);

        if (!imagen) {

            req.session.mensaje = "Imagen no encontrada";

            return res.redirect("/admin/denuncias");
        }

        // BUSCAR PUBLICACIÓN
        const publicacion = await Publicacion.findByPk(
            imagen.publicacion_id,
            {
                include: [
                    {
                        model: Imagen
                    }
                ]
            }
        );

        if (!publicacion) {

            req.session.mensaje = "Publicación no encontrada";

            return res.redirect("/admin/denuncias");
        }

        // ELIMINAR PUBLICACIÓN
        publicacion.estado = "eliminada";

        await publicacion.save();

        // ELIMINAR TODAS LAS IMÁGENES DE LA PUBLICACIÓN
        for (const img of publicacion.Imagens) {

            img.estado = "eliminada";

            await img.save();
        }

        // BUSCAR AUTOR
        const usuario = await User.findByPk(
            publicacion.usuario_id
        );

        // SUMAR STRIKE
        usuario.publicaciones_eliminadas += 1;

        // DESACTIVAR CUENTA
        if (usuario.publicaciones_eliminadas >= 3) {

            usuario.estadoCuenta = "inactiva";

            req.session.mensaje =
                `Publicación eliminada. El usuario ${usuario.username} fue desactivado automáticamente`;

        } else {

            req.session.mensaje =
                `Publicación eliminada. Strike ${usuario.publicaciones_eliminadas}/3`;
        }

        await usuario.save();

        // RESOLVER DENUNCIAS
        await Denuncia.update(
            {
                resuelta: true
            },
            {
                where: {
                    imagen_id: imagenId
                }
            }
        );

        // REDIRECT
        res.redirect("/admin/denuncias");

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error", {
            codigo: "500",
            mensaje: "Error al eliminar publicación",
            descripcion: "Intentá nuevamente más tarde."
        });
    }
};

export const showHistorial = async (req, res) => {

    try {

        const publicaciones = await Publicacion.findAll({

            where: {
                estado: "eliminada"
            },

            include: [
                {
                    model: User
                },
                {
                    model: Imagen
                }
            ],

            order: [
                ["fecha", "DESC"]
            ]
        });

        res.render("pages/adminHistorial", {
            publicaciones,
            usuario: req.session.usuario
        });

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error", {
            codigo: "500",
            mensaje: "Error al cargar historial",
            descripcion: "Intentá nuevamente más tarde."
        });
    }
};